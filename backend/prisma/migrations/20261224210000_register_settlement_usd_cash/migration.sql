-- Persist USD cash arqueo on register settlements. Historical rows stay NULL.
ALTER TABLE "corte_cajas" ADD COLUMN "expected_cash_usd" DECIMAL(18,4),
ADD COLUMN "counted_cash_usd" DECIMAL(18,4),
ADD COLUMN "difference_usd" DECIMAL(18,4);
