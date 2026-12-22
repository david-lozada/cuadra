'use client';

import { useAuth } from '@/providers/auth-provider';
import { hasPlanLevel, type PlanTier } from '@/lib/plan/plan-level';

/** True when the active org plan meets `required`, or the platform master bypass applies. */
export function usePlanLevel(required: PlanTier): boolean {
  const { currentOrg, systemRoleSlug } = useAuth();
  return hasPlanLevel(currentOrg?.plan?.name, required, { systemRoleSlug });
}
