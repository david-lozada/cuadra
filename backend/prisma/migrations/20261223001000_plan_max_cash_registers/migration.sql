-- AlterTable
ALTER TABLE "plans" ADD COLUMN "max_cash_registers" INTEGER;

UPDATE "plans" SET "max_cash_registers" = 1 WHERE "name" IN ('basico', 'free', 'Free');
UPDATE "plans" SET "max_cash_registers" = 3 WHERE "name" IN ('negocio', 'starter');
UPDATE "plans" SET "max_cash_registers" = NULL WHERE "name" IN ('profesional', 'professional', 'empresarial', 'enterprise');
