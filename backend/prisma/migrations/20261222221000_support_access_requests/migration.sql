-- Admin-initiated support access requests awaiting customer approval.
CREATE TABLE "support_access_requests" (
    "id" UUID NOT NULL,
    "requested_by_id" UUID NOT NULL,
    "target_user_id" UUID NOT NULL,
    "organization_id" UUID,
    "reason" TEXT NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "expires_at" TIMESTAMPTZ NOT NULL,
    "responded_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "support_access_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "support_access_requests_duration_minutes_check" CHECK ("duration_minutes" >= 60 AND "duration_minutes" <= 1440),
    CONSTRAINT "support_access_requests_status_check" CHECK ("status" IN ('pending', 'approved', 'rejected', 'cancelled', 'expired'))
);

CREATE INDEX "support_access_requests_target_user_id_status_idx" ON "support_access_requests"("target_user_id", "status");
CREATE INDEX "support_access_requests_status_created_at_idx" ON "support_access_requests"("status", "created_at");

ALTER TABLE "support_access_requests" ADD CONSTRAINT "support_access_requests_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "support_access_requests" ADD CONSTRAINT "support_access_requests_target_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "support_access_requests" ADD CONSTRAINT "support_access_requests_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
