-- Split platform operators from tenant members without splitting the users table.
-- Email uniqueness, password hashing, and refresh tokens stay on `users`.

CREATE TYPE "UserKind" AS ENUM ('tenant', 'platform');

ALTER TABLE "users" ADD COLUMN "kind" "UserKind" NOT NULL DEFAULT 'tenant';

CREATE INDEX "users_kind_idx" ON "users"("kind");

-- Support is a platform role below admin (90) and above org executive (80) is not required;
-- level 70 keeps admin able to manage support staff under PR #26 hierarchy.
INSERT INTO "roles" ("id", "name", "slug", "type", "level", "created_at", "updated_at")
SELECT gen_random_uuid(), 'Support', 'support', 'system', 70, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "roles" WHERE "slug" = 'support');

-- Existing master/admin (and support, if already present) become platform users.
UPDATE "users" AS u
SET "kind" = 'platform'
FROM "roles" AS r
WHERE u."id_role" = r."id"
  AND r."slug" IN ('master', 'admin', 'support');

-- Seeded operator was created as `admin`; promote that account to `master`.
UPDATE "users" AS u
SET
  "id_role" = master_role."id",
  "kind" = 'platform',
  "current_organization_id" = NULL
FROM "roles" AS master_role
WHERE master_role."slug" = 'master'
  AND u."email" = 'admin@cuadra.app';

-- Platform staff must not keep org memberships outside a future support session (PR 3).
DELETE FROM "user_organizations" AS uo
USING "users" AS u
WHERE uo."user_id" = u."id"
  AND u."kind" = 'platform';

UPDATE "users"
SET "current_organization_id" = NULL
WHERE "kind" = 'platform';

-- Tenant accounts must never keep a platform system role on users.id_role.
UPDATE "users" AS u
SET "id_role" = employee_role."id"
FROM "roles" AS current_role, "roles" AS employee_role
WHERE u."id_role" = current_role."id"
  AND employee_role."slug" = 'employee'
  AND u."kind" = 'tenant'
  AND current_role."slug" IN ('master', 'admin', 'support');

-- If Default Organization lost its only member (the former seeded admin),
-- attach a demo tenant executive so the catalog stays usable.
INSERT INTO "users" (
  "id",
  "email",
  "user_name",
  "password",
  "first_name",
  "last_name",
  "id_role",
  "kind",
  "must_change_password",
  "is_active",
  "version",
  "created_at",
  "updated_at",
  "current_organization_id"
)
SELECT
  gen_random_uuid(),
  'demo@cuadra.app',
  'demo',
  '$2b$10$wNevxTXraU9W8Z/g5qagJege7j4kvOVwRXv9NPRWvtKG3JEWHUJDK',
  'Demo',
  'Ejecutivo',
  employee_role."id",
  'tenant',
  false,
  true,
  0,
  NOW(),
  NOW(),
  org."id"
FROM "organizations" AS org
CROSS JOIN "roles" AS employee_role
WHERE org."slug" = 'default'
  AND employee_role."slug" = 'employee'
  AND NOT EXISTS (
    SELECT 1 FROM "user_organizations" AS uo WHERE uo."organization_id" = org."id"
  )
  AND NOT EXISTS (
    SELECT 1 FROM "users" AS existing WHERE existing."email" = 'demo@cuadra.app'
  );

INSERT INTO "user_organizations" ("user_id", "organization_id", "role_id", "created_at")
SELECT demo_user."id", org."id", executive_role."id", NOW()
FROM "users" AS demo_user
CROSS JOIN "organizations" AS org
CROSS JOIN "roles" AS executive_role
WHERE demo_user."email" = 'demo@cuadra.app'
  AND org."slug" = 'default'
  AND executive_role."slug" = 'executive'
  AND NOT EXISTS (
    SELECT 1
    FROM "user_organizations" AS uo
    WHERE uo."user_id" = demo_user."id"
      AND uo."organization_id" = org."id"
  )
  AND NOT EXISTS (
    SELECT 1 FROM "user_organizations" AS uo WHERE uo."organization_id" = org."id"
  );

UPDATE "users" AS demo_user
SET "current_organization_id" = org."id"
FROM "organizations" AS org
WHERE demo_user."email" = 'demo@cuadra.app'
  AND org."slug" = 'default'
  AND demo_user."kind" = 'tenant'
  AND demo_user."current_organization_id" IS NULL;
