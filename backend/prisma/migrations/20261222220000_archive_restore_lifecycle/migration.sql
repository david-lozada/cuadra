-- Additive archive metadata for users and organizations.
-- Existing rows stay unarchived (NULL) so staging/production data remains valid.

ALTER TABLE "users" ADD COLUMN "archived_at" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "archived_by_id" UUID;
CREATE INDEX "users_archived_at_idx" ON "users"("archived_at");

ALTER TABLE "organizations" ADD COLUMN "archived_at" TIMESTAMP(3);
ALTER TABLE "organizations" ADD COLUMN "archived_by_id" UUID;
CREATE INDEX "organizations_archived_at_idx" ON "organizations"("archived_at");
