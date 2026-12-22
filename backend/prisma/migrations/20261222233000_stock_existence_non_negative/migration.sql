-- Clamp legacy negative stock so the CHECK constraint can be applied safely.
UPDATE "stocks"
SET "existence" = 0
WHERE "existence" < 0;

UPDATE "products" p
SET "total_existence" = COALESCE((
  SELECT SUM(s."existence")
  FROM "stocks" s
  WHERE s."id_product" = p."id"
    AND s."available" = true
    AND s."deleted_at" IS NULL
), 0);

ALTER TABLE "stocks"
  ADD CONSTRAINT "stocks_existence_non_negative" CHECK ("existence" >= 0);
