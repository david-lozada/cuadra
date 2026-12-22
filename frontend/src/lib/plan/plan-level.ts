export const PLAN_ORDER = {
  free: 0,
  basico: 0,
  starter: 1,
  negocio: 1,
  professional: 2,
  profesional: 2,
  enterprise: 3,
  empresarial: 3,
} as const;

export type PlanTier = keyof typeof PLAN_ORDER;

export function hasPlanLevel(
  planName: string | null | undefined,
  required: PlanTier,
  options?: { systemRoleSlug?: string | null },
): boolean {
  if (options?.systemRoleSlug === 'master') return true;
  if (!planName) return false;
  const current = PLAN_ORDER[planName as PlanTier];
  const needed = PLAN_ORDER[required];
  if (current === undefined || needed === undefined) return false;
  return current >= needed;
}
