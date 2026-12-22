-- Additive multi-account collection methods. Existing Pago Móvil rows stay in place.
CREATE TABLE "organization_payment_accounts" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "alias" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "details" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "organization_payment_accounts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "organization_payment_accounts_organization_id_idx" ON "organization_payment_accounts"("organization_id");

CREATE INDEX "organization_payment_accounts_organization_id_type_idx" ON "organization_payment_accounts"("organization_id", "type");

CREATE INDEX "organization_payment_accounts_deleted_at_idx" ON "organization_payment_accounts"("deleted_at");

CREATE UNIQUE INDEX "organization_payment_accounts_org_type_default_uidx"
  ON "organization_payment_accounts"("organization_id", "type")
  WHERE "is_default" = true AND "deleted_at" IS NULL;

ALTER TABLE "organization_payment_accounts"
  ADD CONSTRAINT "organization_payment_accounts_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- Surface any existing tenant Pago Móvil config as the default pago_movil account.
INSERT INTO "organization_payment_accounts" (
    "id",
    "organization_id",
    "alias",
    "type",
    "currency",
    "details",
    "is_active",
    "is_default",
    "version",
    "created_at",
    "updated_at",
    "deleted_at"
)
SELECT
    gen_random_uuid(),
    c."organization_id",
    'Pago Móvil',
    'pago_movil',
    'VES',
    jsonb_build_object(
        'bankId', c."bank_id",
        'phoneNumber', c."phone_number",
        'idNumber', c."id_number"
    ),
    c."is_active",
    true,
    0,
    c."created_at",
    c."updated_at",
    c."deleted_at"
FROM "pago_movil_configs" c
WHERE NOT EXISTS (
    SELECT 1
    FROM "organization_payment_accounts" a
    WHERE a."organization_id" = c."organization_id"
      AND a."type" = 'pago_movil'
      AND a."deleted_at" IS NULL
);
