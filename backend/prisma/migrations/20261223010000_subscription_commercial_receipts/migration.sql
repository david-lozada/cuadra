-- Client billing/fiscal profile. Nullable so existing organizations migrate cleanly.
ALTER TABLE "organizations"
  ADD COLUMN "fiscal_name" TEXT,
  ADD COLUMN "tax_id" TEXT,
  ADD COLUMN "fiscal_address" TEXT,
  ADD COLUMN "billing_email" TEXT;

-- Platform-wide atomic counters (invoice numbering, future global sequences).
CREATE TABLE "platform_counters" (
    "key" TEXT NOT NULL,
    "last_value" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_counters_pkey" PRIMARY KEY ("key")
);

-- Commercial subscription receipts. Snapshots freeze issuer/client data at issuance.
-- fiscal_control_number and tax breakdown stay nullable for a later SENIAT fiscal invoice.
CREATE TABLE "subscription_invoices" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "subscription_payment_id" UUID NOT NULL,
    "invoice_number" TEXT NOT NULL,
    "sequence_number" INTEGER NOT NULL,
    "document_type" TEXT NOT NULL DEFAULT 'COMMERCIAL_RECEIPT',
    "status" TEXT NOT NULL DEFAULT 'ISSUED',
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issuer_name" TEXT NOT NULL,
    "issuer_tax_id" TEXT,
    "issuer_address" TEXT,
    "issuer_email" TEXT,
    "client_organization_name" TEXT NOT NULL,
    "client_fiscal_name" TEXT,
    "client_tax_id" TEXT,
    "client_fiscal_address" TEXT,
    "client_billing_email" TEXT,
    "plan_name" TEXT NOT NULL,
    "plan_label" TEXT NOT NULL,
    "billing_interval" TEXT NOT NULL,
    "period_start" TIMESTAMP(3) NOT NULL,
    "period_end" TIMESTAMP(3) NOT NULL,
    "payment_method" TEXT NOT NULL,
    "payment_reference" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "subtotal_cents" INTEGER NOT NULL,
    "tax_cents" INTEGER NOT NULL DEFAULT 0,
    "total_cents" INTEGER NOT NULL,
    "exchange_rate" DECIMAL(18,6),
    "total_ves" DECIMAL(18,4),
    "fiscal_control_number" TEXT,
    "tax_rate_bps" INTEGER,
    "taxable_base_cents" INTEGER,
    "pdf_storage_key" TEXT,
    "pdf_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscription_invoices_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "subscription_invoices_subscription_payment_id_key" ON "subscription_invoices"("subscription_payment_id");
CREATE UNIQUE INDEX "subscription_invoices_invoice_number_key" ON "subscription_invoices"("invoice_number");
CREATE INDEX "subscription_invoices_organization_id_idx" ON "subscription_invoices"("organization_id");
CREATE INDEX "subscription_invoices_status_idx" ON "subscription_invoices"("status");
CREATE INDEX "subscription_invoices_issued_at_idx" ON "subscription_invoices"("issued_at");
CREATE INDEX "subscription_invoices_document_type_idx" ON "subscription_invoices"("document_type");

ALTER TABLE "subscription_invoices"
  ADD CONSTRAINT "subscription_invoices_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "subscription_invoices"
  ADD CONSTRAINT "subscription_invoices_subscription_payment_id_fkey"
  FOREIGN KEY ("subscription_payment_id") REFERENCES "subscription_payments"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill commercial receipts for payments already approved before this migration.
WITH numbered AS (
  SELECT
    p."id" AS payment_id,
    p."organization_id",
    p."method",
    p."reference",
    p."amount_usd",
    p."billing_interval",
    COALESCE(p."reviewed_at", p."created_at") AS issued_at,
    o."name" AS org_name,
    o."fiscal_name",
    o."tax_id",
    o."fiscal_address",
    o."billing_email",
    pl."name" AS plan_name,
    pl."label" AS plan_label,
    EXTRACT(YEAR FROM COALESCE(p."reviewed_at", p."created_at"))::integer AS issue_year,
    ROW_NUMBER() OVER (
      PARTITION BY EXTRACT(YEAR FROM COALESCE(p."reviewed_at", p."created_at"))
      ORDER BY COALESCE(p."reviewed_at", p."created_at") ASC, p."id" ASC
    ) AS seq
  FROM "subscription_payments" p
  INNER JOIN "organizations" o ON o."id" = p."organization_id"
  INNER JOIN "plans" pl ON pl."id" = p."plan_id"
  WHERE p."status" = 'approved'
    AND p."deleted_at" IS NULL
)
INSERT INTO "subscription_invoices" (
  "id",
  "organization_id",
  "subscription_payment_id",
  "invoice_number",
  "sequence_number",
  "document_type",
  "status",
  "issued_at",
  "issuer_name",
  "issuer_tax_id",
  "issuer_address",
  "issuer_email",
  "client_organization_name",
  "client_fiscal_name",
  "client_tax_id",
  "client_fiscal_address",
  "client_billing_email",
  "plan_name",
  "plan_label",
  "billing_interval",
  "period_start",
  "period_end",
  "payment_method",
  "payment_reference",
  "currency",
  "subtotal_cents",
  "tax_cents",
  "total_cents",
  "created_at",
  "updated_at"
)
SELECT
  gen_random_uuid(),
  numbered.organization_id,
  numbered.payment_id,
  'CUAD-' || numbered.issue_year::text || '-' || LPAD(numbered.seq::text, 6, '0'),
  numbered.seq,
  'COMMERCIAL_RECEIPT',
  'ISSUED',
  numbered.issued_at,
  'Cuadra',
  NULL,
  'Venezuela',
  'billing@cuadra.app',
  numbered.org_name,
  numbered.fiscal_name,
  numbered.tax_id,
  numbered.fiscal_address,
  numbered.billing_email,
  numbered.plan_name,
  numbered.plan_label,
  COALESCE(numbered.billing_interval, 'monthly'),
  numbered.issued_at,
  numbered.issued_at + CASE
    WHEN numbered.billing_interval = 'annual' THEN INTERVAL '365 days'
    ELSE INTERVAL '30 days'
  END,
  numbered.method,
  numbered.reference,
  'USD',
  ROUND(numbered.amount_usd * 100)::integer,
  0,
  ROUND(numbered.amount_usd * 100)::integer,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM numbered;

INSERT INTO "platform_counters" ("key", "last_value", "updated_at")
SELECT
  'subscription_invoice:' || EXTRACT(YEAR FROM "issued_at")::integer::text,
  MAX("sequence_number"),
  CURRENT_TIMESTAMP
FROM "subscription_invoices"
GROUP BY EXTRACT(YEAR FROM "issued_at");
