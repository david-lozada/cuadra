-- Snapshot sale-time unit cost (USD) so historical COGS does not follow later baseCost edits.
ALTER TABLE "sale_details" ADD COLUMN "unit_cost_usd" DECIMAL(18,4);
