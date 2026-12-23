-- Optional Cashea order code and calculator metadata on mixed-payment lines.
ALTER TABLE "sale_payments" ADD COLUMN "reference" TEXT;
ALTER TABLE "sale_payments" ADD COLUMN "meta" JSONB;
