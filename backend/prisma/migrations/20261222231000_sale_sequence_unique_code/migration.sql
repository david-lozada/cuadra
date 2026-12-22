-- Per-organization sequential sale numbering.
CREATE TABLE "organization_counters" (
    "organization_id" UUID NOT NULL,
    "last_value" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_counters_pkey" PRIMARY KEY ("organization_id")
);

ALTER TABLE "organization_counters"
  ADD CONSTRAINT "organization_counters_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- Seed counters from the highest numeric sale code already issued per org.
INSERT INTO "organization_counters" ("organization_id", "last_value", "updated_at")
SELECT
  s."organization_id",
  COALESCE(MAX(CASE WHEN s."code" ~ '^[0-9]+$' THEN s."code"::integer ELSE NULL END), 0),
  CURRENT_TIMESTAMP
FROM "sales" s
GROUP BY s."organization_id";

-- Deduplicate legacy sale codes so the unique index can be created on staging.
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY organization_id, code
      ORDER BY created_at ASC, id ASC
    ) AS rn
  FROM sales
  WHERE code IS NOT NULL
)
UPDATE sales AS s
SET code = s.code || '-dup-' || ranked.rn::text
FROM ranked
WHERE s.id = ranked.id
  AND ranked.rn > 1;

CREATE UNIQUE INDEX "sales_organization_id_code_key" ON "sales"("organization_id", "code");
