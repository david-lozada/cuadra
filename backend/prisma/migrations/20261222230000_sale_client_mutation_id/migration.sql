-- Idempotency key for POS / offline sale retries. Multiple NULLs remain allowed.
ALTER TABLE "sales" ADD COLUMN "client_mutation_id" TEXT;

CREATE UNIQUE INDEX "sales_organization_id_client_mutation_id_key" ON "sales"("organization_id", "client_mutation_id");
