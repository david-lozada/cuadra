-- Consent-gated support access grants and impersonation audit sessions.
CREATE TABLE "support_access_grants" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "granted_by_user_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_access_grants_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "support_impersonation_sessions" (
    "id" UUID NOT NULL,
    "grant_id" UUID NOT NULL,
    "admin_user_id" UUID NOT NULL,
    "target_user_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "reason" TEXT,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMPTZ,
    "expires_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "support_impersonation_sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "support_access_grants_user_id_organization_id_idx" ON "support_access_grants"("user_id", "organization_id");
CREATE INDEX "support_access_grants_expires_at_idx" ON "support_access_grants"("expires_at");
CREATE INDEX "support_access_grants_revoked_at_idx" ON "support_access_grants"("revoked_at");

CREATE INDEX "support_impersonation_sessions_grant_id_idx" ON "support_impersonation_sessions"("grant_id");
CREATE INDEX "support_impersonation_sessions_admin_user_id_idx" ON "support_impersonation_sessions"("admin_user_id");
CREATE INDEX "support_impersonation_sessions_target_user_id_started_at_idx" ON "support_impersonation_sessions"("target_user_id", "started_at");
CREATE INDEX "support_impersonation_sessions_ended_at_idx" ON "support_impersonation_sessions"("ended_at");
CREATE INDEX "support_impersonation_sessions_expires_at_idx" ON "support_impersonation_sessions"("expires_at");

ALTER TABLE "support_access_grants" ADD CONSTRAINT "support_access_grants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "support_access_grants" ADD CONSTRAINT "support_access_grants_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "support_access_grants" ADD CONSTRAINT "support_access_grants_granted_by_user_id_fkey" FOREIGN KEY ("granted_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "support_impersonation_sessions" ADD CONSTRAINT "support_impersonation_sessions_grant_id_fkey" FOREIGN KEY ("grant_id") REFERENCES "support_access_grants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "support_impersonation_sessions" ADD CONSTRAINT "support_impersonation_sessions_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "support_impersonation_sessions" ADD CONSTRAINT "support_impersonation_sessions_target_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "support_impersonation_sessions" ADD CONSTRAINT "support_impersonation_sessions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
