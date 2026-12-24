-- Additive discount-code tables and nullable payment/invoice columns.
-- Existing subscription payments keep amount_usd as the charged amount.

CREATE TABLE "discount_codes" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    "applicable_intervals" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "duration" TEXT NOT NULL DEFAULT 'ONCE',
    "duration_cycles" INTEGER,
    "max_redemptions" INTEGER,
    "max_per_org" INTEGER NOT NULL DEFAULT 1,
    "reserved_count" INTEGER NOT NULL DEFAULT 0,
    "redeemed_count" INTEGER NOT NULL DEFAULT 0,
    "starts_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "discount_codes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "discount_codes_code_key" ON "discount_codes"("code");
CREATE INDEX "discount_codes_is_active_idx" ON "discount_codes"("is_active");
CREATE INDEX "discount_codes_created_by_id_idx" ON "discount_codes"("created_by_id");
CREATE INDEX "discount_codes_expires_at_idx" ON "discount_codes"("expires_at");

ALTER TABLE "discount_codes"
  ADD CONSTRAINT "discount_codes_created_by_id_fkey"
  FOREIGN KEY ("created_by_id") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "discount_code_plans" (
    "discount_code_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,

    CONSTRAINT "discount_code_plans_pkey" PRIMARY KEY ("discount_code_id","plan_id")
);

CREATE INDEX "discount_code_plans_plan_id_idx" ON "discount_code_plans"("plan_id");

ALTER TABLE "discount_code_plans"
  ADD CONSTRAINT "discount_code_plans_discount_code_id_fkey"
  FOREIGN KEY ("discount_code_id") REFERENCES "discount_codes"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "discount_code_plans"
  ADD CONSTRAINT "discount_code_plans_plan_id_fkey"
  FOREIGN KEY ("plan_id") REFERENCES "plans"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "subscription_payments"
  ADD COLUMN "discount_code_id" UUID,
  ADD COLUMN "discount_code_snapshot" TEXT,
  ADD COLUMN "original_amount_usd" DECIMAL(18,4),
  ADD COLUMN "discount_amount_usd" DECIMAL(18,4);

CREATE INDEX "subscription_payments_discount_code_id_idx" ON "subscription_payments"("discount_code_id");

ALTER TABLE "subscription_payments"
  ADD CONSTRAINT "subscription_payments_discount_code_id_fkey"
  FOREIGN KEY ("discount_code_id") REFERENCES "discount_codes"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "discount_redemptions" (
    "id" UUID NOT NULL,
    "discount_code_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RESERVED',
    "cycle_number" INTEGER NOT NULL DEFAULT 1,
    "original_amount_cents" INTEGER NOT NULL,
    "discount_amount_cents" INTEGER NOT NULL,
    "final_amount_cents" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "discount_redemptions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "discount_redemptions_payment_id_key" ON "discount_redemptions"("payment_id");
CREATE INDEX "discount_redemptions_discount_code_id_idx" ON "discount_redemptions"("discount_code_id");
CREATE INDEX "discount_redemptions_organization_id_idx" ON "discount_redemptions"("organization_id");
CREATE INDEX "discount_redemptions_status_idx" ON "discount_redemptions"("status");

ALTER TABLE "discount_redemptions"
  ADD CONSTRAINT "discount_redemptions_discount_code_id_fkey"
  FOREIGN KEY ("discount_code_id") REFERENCES "discount_codes"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "discount_redemptions"
  ADD CONSTRAINT "discount_redemptions_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "discount_redemptions"
  ADD CONSTRAINT "discount_redemptions_payment_id_fkey"
  FOREIGN KEY ("payment_id") REFERENCES "subscription_payments"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "subscription_invoices"
  ADD COLUMN "discount_cents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "discount_code" TEXT;
