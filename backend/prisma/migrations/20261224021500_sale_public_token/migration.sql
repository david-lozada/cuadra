-- Additive nullable share token so existing sales keep working with zero backfill.
ALTER TABLE "sales" ADD COLUMN "public_token" TEXT;

CREATE UNIQUE INDEX "sales_public_token_key" ON "sales"("public_token");
