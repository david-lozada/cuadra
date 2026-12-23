-- Optional purchase-invoice metadata on inventory batches.
-- All columns are nullable so existing lots migrate without data loss.
ALTER TABLE "batches"
  ADD COLUMN "invoice_number" VARCHAR(80),
  ADD COLUMN "invoice_control_number" VARCHAR(80),
  ADD COLUMN "invoice_date" DATE,
  ADD COLUMN "supplier_id" UUID;

CREATE INDEX "batches_supplier_id_idx" ON "batches"("supplier_id");
CREATE INDEX "batches_invoice_number_idx" ON "batches"("invoice_number");

ALTER TABLE "batches"
  ADD CONSTRAINT "batches_supplier_id_fkey"
  FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
