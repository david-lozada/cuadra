-- Persist company assignments chosen when inviting a tenant member.
ALTER TABLE "invites" ADD COLUMN "company_ids" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[];
