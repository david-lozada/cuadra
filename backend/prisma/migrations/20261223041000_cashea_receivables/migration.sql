-- Cashea financed balances, tracked separately from customer AccountsReceivable.
CREATE TABLE "cashea_receivables" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "company_id" UUID,
    "sale_id" UUID NOT NULL,
    "caja_apertura_id" UUID,
    "order_code" TEXT NOT NULL,
    "financed_amount" DECIMAL(18,4) NOT NULL,
    "currency" TEXT NOT NULL,
    "cashea_level" INTEGER,
    "down_payment_percent" DECIMAL(18,4),
    "cashea_line" TEXT NOT NULL DEFAULT 'principal',
    "commission_percent" DECIMAL(18,4),
    "expected_net" DECIMAL(18,4),
    "status" TEXT NOT NULL DEFAULT 'pending',
    "settled_at" TIMESTAMP(3),
    "settled_net_amount" DECIMAL(18,4),
    "commission_amount" DECIMAL(18,4),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cashea_receivables_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "cashea_receivables_sale_id_key" ON "cashea_receivables"("sale_id");
CREATE INDEX "cashea_receivables_organization_id_idx" ON "cashea_receivables"("organization_id");
CREATE INDEX "cashea_receivables_status_idx" ON "cashea_receivables"("status");
CREATE INDEX "cashea_receivables_caja_apertura_id_idx" ON "cashea_receivables"("caja_apertura_id");
CREATE INDEX "cashea_receivables_order_code_idx" ON "cashea_receivables"("order_code");
CREATE INDEX "cashea_receivables_company_id_idx" ON "cashea_receivables"("company_id");

ALTER TABLE "cashea_receivables"
  ADD CONSTRAINT "cashea_receivables_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "cashea_receivables"
  ADD CONSTRAINT "cashea_receivables_company_id_fkey"
  FOREIGN KEY ("company_id") REFERENCES "companies"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "cashea_receivables"
  ADD CONSTRAINT "cashea_receivables_sale_id_fkey"
  FOREIGN KEY ("sale_id") REFERENCES "sales"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "cashea_receivables"
  ADD CONSTRAINT "cashea_receivables_caja_apertura_id_fkey"
  FOREIGN KEY ("caja_apertura_id") REFERENCES "caja_aperturas"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
