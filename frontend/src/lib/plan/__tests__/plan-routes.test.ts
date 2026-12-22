import { describe, expect, it } from 'vitest';
import { planGateForPath } from '../plan-routes';

describe('planGateForPath', () => {
  it('gates Negocio modules', () => {
    expect(planGateForPath('/batches')?.requiredPlan).toBe('negocio');
    expect(planGateForPath('/exchange-rates')?.requiredPlan).toBe('negocio');
    expect(planGateForPath('/reports')?.requiredPlan).toBe('negocio');
  });

  it('gates Profesional modules, including nested transaction routes', () => {
    expect(planGateForPath('/companies')?.requiredPlan).toBe('profesional');
    expect(planGateForPath('/assistant')?.requiredPlan).toBe('profesional');
    expect(planGateForPath('/settings/payments/transactions')?.requiredPlan).toBe(
      'profesional',
    );
  });

  it('leaves Básico routes ungated', () => {
    expect(planGateForPath('/purchase-orders')).toBeUndefined();
    expect(planGateForPath('/suppliers')).toBeUndefined();
    expect(planGateForPath('/dashboard')).toBeUndefined();
    expect(planGateForPath('/settings/payments')).toBeUndefined();
  });
});
