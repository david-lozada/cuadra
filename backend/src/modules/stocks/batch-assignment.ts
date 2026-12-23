import { ForbiddenException } from '@nestjs/common';
import { PLAN_ORDER } from '../../common/plans/plan-catalog';
import type { TenantContext } from '../tenant/context.service';

/** Assigning a lote to a stock row requires Negocio or higher. */
export function assertBatchAssignmentAllowed(
  ctx: TenantContext | undefined,
  idBatch?: string,
) {
  if (!idBatch) return;
  if (ctx?.isSuperAdmin || ctx?.systemRole === 'master') return;
  const planName = ctx?.plan?.name;
  const current = planName ? PLAN_ORDER[planName] : undefined;
  if (current === undefined || current < PLAN_ORDER.negocio) {
    throw new ForbiddenException('PLAN.UPGRADE_REQUIRED');
  }
}
