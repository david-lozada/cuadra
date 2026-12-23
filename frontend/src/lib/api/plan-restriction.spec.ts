import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  getPlanRestrictionMessage,
  isPlanRestrictionError,
} from '@/lib/api/plan-restriction';
import { notifyApiError } from '@/lib/api/user-facing-api-error';

vi.mock('sileo', () => ({
  sileo: { warning: vi.fn(), error: vi.fn() },
}));

import { sileo } from 'sileo';

function planError(message: string, details?: unknown) {
  return {
    response: {
      status: 403,
      data: { error: { code: 'HTTP_403', message, details } },
    },
  };
}

describe('plan restriction mapping', () => {
  beforeEach(() => {
    vi.mocked(sileo.warning).mockClear();
    vi.mocked(sileo.error).mockClear();
  });

  it('detects PLAN.* messages returned by the backend', () => {
    expect(isPlanRestrictionError(planError('PLAN.UPGRADE_REQUIRED'))).toBe(true);
    expect(isPlanRestrictionError(planError('PLAN.NO_PLAN'))).toBe(true);
    expect(isPlanRestrictionError(planError('PLAN.LIMIT_REACHED'))).toBe(true);
    expect(isPlanRestrictionError(planError('PLAN.MAX_CASH_REGISTERS_REACHED'))).toBe(true);
    expect(isPlanRestrictionError(planError('PRODUCT.NOT_FOUND'))).toBe(false);
  });

  it('translates PLAN.UPGRADE_REQUIRED into Spanish copy and never returns the raw key', () => {
    const message = getPlanRestrictionMessage(planError('PLAN.UPGRADE_REQUIRED'));
    expect(message).toBe('Esta acción requiere un plan superior. Actualiza tu plan para continuar.');
    expect(message).not.toContain('PLAN.');
  });

  it('translates PLAN.NO_PLAN and PLAN.LIMIT_REACHED', () => {
    expect(getPlanRestrictionMessage(planError('PLAN.NO_PLAN'))).toBe(
      'Tu organización no tiene un plan activo. Elige un plan para continuar.',
    );
    expect(getPlanRestrictionMessage(planError('PLAN.LIMIT_REACHED'))).toBe(
      'Alcanzaste el límite de tu plan actual. Actualiza tu plan para continuar.',
    );
    expect(getPlanRestrictionMessage(planError('PLAN.MAX_CASH_REGISTERS_REACHED'))).toBe(
      'Alcanzaste el límite de cajas de tu plan. Actualiza tu plan para añadir más cajas.',
    );
  });

  it('preserves plan name and limit details when the backend returns them', () => {
    expect(
      getPlanRestrictionMessage(planError('PLAN.UPGRADE_REQUIRED', { requiredPlan: 'starter' })),
    ).toBe('Esta acción requiere el plan starter o superior. Actualiza tu plan para continuar.');
    expect(getPlanRestrictionMessage(planError('PLAN.LIMIT_REACHED', { limit: 50 }))).toBe(
      'Alcanzaste el límite de 50 de tu plan actual. Actualiza tu plan para continuar.',
    );
  });

  it('falls back to a generic Spanish plan notice for unknown PLAN.* codes', () => {
    const message = getPlanRestrictionMessage(planError('PLAN.FEATURE_LOCKED'));
    expect(message).toBe('Esta acción no está disponible en tu plan actual. Actualiza tu plan para continuar.');
    expect(message).not.toContain('PLAN.');
  });

  it('shows a warning toast instead of an error toast', () => {
    notifyApiError(planError('PLAN.UPGRADE_REQUIRED'), 'fallback');
    expect(sileo.warning).toHaveBeenCalledWith({
      description: 'Esta acción requiere un plan superior. Actualiza tu plan para continuar.',
    });
    expect(sileo.error).not.toHaveBeenCalled();
  });
});
