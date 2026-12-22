-- Per-organization membership activation (does not deactivate the global user).
ALTER TABLE "user_organizations" ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX "user_organizations_organization_id_is_active_idx" ON "user_organizations"("organization_id", "is_active");

-- Many-to-many user ↔ company assignments within an organization.
CREATE TABLE "user_companies" (
    "user_id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_companies_pkey" PRIMARY KEY ("user_id","company_id")
);

CREATE INDEX "user_companies_company_id_idx" ON "user_companies"("company_id");
CREATE INDEX "user_companies_user_id_idx" ON "user_companies"("user_id");

ALTER TABLE "user_companies" ADD CONSTRAINT "user_companies_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "user_companies" ADD CONSTRAINT "user_companies_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Additive nullable company scope on operational records.
ALTER TABLE "sales" ADD COLUMN "company_id" UUID;
ALTER TABLE "cajas" ADD COLUMN "company_id" UUID;
ALTER TABLE "caja_aperturas" ADD COLUMN "company_id" UUID;
ALTER TABLE "stocks" ADD COLUMN "company_id" UUID;

CREATE INDEX "sales_organization_id_company_id_idx" ON "sales"("organization_id", "company_id");
CREATE INDEX "cajas_organization_id_company_id_idx" ON "cajas"("organization_id", "company_id");
CREATE INDEX "caja_aperturas_organization_id_company_id_idx" ON "caja_aperturas"("organization_id", "company_id");
CREATE INDEX "stocks_organization_id_company_id_idx" ON "stocks"("organization_id", "company_id");

ALTER TABLE "sales" ADD CONSTRAINT "sales_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "cajas" ADD CONSTRAINT "cajas_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "caja_aperturas" ADD CONSTRAINT "caja_aperturas_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "stocks" ADD CONSTRAINT "stocks_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill operational rows to the organization's earliest company when one exists.
WITH primary_company AS (
  SELECT DISTINCT ON ("organization_id")
    "organization_id",
    "id" AS "company_id"
  FROM "companies"
  WHERE "deleted_at" IS NULL
  ORDER BY "organization_id", "created_at" ASC, "id" ASC
)
UPDATE "sales" s
SET "company_id" = pc."company_id"
FROM primary_company pc
WHERE s."organization_id" = pc."organization_id"
  AND s."company_id" IS NULL;

WITH primary_company AS (
  SELECT DISTINCT ON ("organization_id")
    "organization_id",
    "id" AS "company_id"
  FROM "companies"
  WHERE "deleted_at" IS NULL
  ORDER BY "organization_id", "created_at" ASC, "id" ASC
)
UPDATE "cajas" c
SET "company_id" = pc."company_id"
FROM primary_company pc
WHERE c."organization_id" = pc."organization_id"
  AND c."company_id" IS NULL;

WITH primary_company AS (
  SELECT DISTINCT ON ("organization_id")
    "organization_id",
    "id" AS "company_id"
  FROM "companies"
  WHERE "deleted_at" IS NULL
  ORDER BY "organization_id", "created_at" ASC, "id" ASC
)
UPDATE "caja_aperturas" a
SET "company_id" = pc."company_id"
FROM primary_company pc
WHERE a."organization_id" = pc."organization_id"
  AND a."company_id" IS NULL;

WITH primary_company AS (
  SELECT DISTINCT ON ("organization_id")
    "organization_id",
    "id" AS "company_id"
  FROM "companies"
  WHERE "deleted_at" IS NULL
  ORDER BY "organization_id", "created_at" ASC, "id" ASC
)
UPDATE "stocks" st
SET "company_id" = pc."company_id"
FROM primary_company pc
WHERE st."organization_id" = pc."organization_id"
  AND st."company_id" IS NULL;

-- Backfill existing members onto every company in their organization.
INSERT INTO "user_companies" ("user_id", "company_id", "is_default", "created_at")
SELECT
  uo."user_id",
  c."id",
  (c."id" = pc."company_id"),
  CURRENT_TIMESTAMP
FROM "user_organizations" uo
INNER JOIN "companies" c
  ON c."organization_id" = uo."organization_id"
 AND c."deleted_at" IS NULL
INNER JOIN (
  SELECT DISTINCT ON ("organization_id")
    "organization_id",
    "id" AS "company_id"
  FROM "companies"
  WHERE "deleted_at" IS NULL
  ORDER BY "organization_id", "created_at" ASC, "id" ASC
) pc ON pc."organization_id" = uo."organization_id"
ON CONFLICT ("user_id", "company_id") DO NOTHING;
