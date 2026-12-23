import {
  CANONICAL_PLANS,
  PLAN_NAMES,
  PLAN_ORDER,
  RETIRED_PLAN_NAMES,
  canonicalPlanName,
  isBasicoPlan,
  planAmountCents,
} from '../plan-catalog';

describe('canonical paid plans', () => {
  it('defines the three paid tiers with monthly and annual cents', () => {
    expect(CANONICAL_PLANS.map((plan) => plan.name)).toEqual([
      PLAN_NAMES.BASICO,
      PLAN_NAMES.NEGOCIO,
      PLAN_NAMES.PROFESIONAL,
    ]);
    expect(CANONICAL_PLANS[0]).toMatchObject({
      amount: 1200,
      annualAmount: 12000,
      maxUsers: 2,
      maxCashRegisters: 1,
    });
    expect(CANONICAL_PLANS[1]).toMatchObject({
      amount: 2900,
      annualAmount: 29000,
      maxUsers: 10,
      maxCashRegisters: 3,
    });
    expect(CANONICAL_PLANS[2]).toMatchObject({
      amount: 5900,
      annualAmount: 59000,
      maxUsers: 50,
      maxCashRegisters: null,
    });
  });

  it('maps legacy free/starter slugs onto the paid ladder', () => {
    expect(canonicalPlanName('free')).toBe('basico');
    expect(canonicalPlanName('starter')).toBe('negocio');
    expect(canonicalPlanName('professional')).toBe('profesional');
    expect(canonicalPlanName('enterprise')).toBe('empresarial');
    expect(canonicalPlanName('empresarial')).toBe('empresarial');
    expect(isBasicoPlan('free')).toBe(true);
    expect(PLAN_ORDER.free).toBe(PLAN_ORDER.basico);
    expect(PLAN_ORDER.starter).toBe(PLAN_ORDER.negocio);
    expect(PLAN_ORDER.empresarial).toBeGreaterThan(PLAN_ORDER.profesional);
    expect(RETIRED_PLAN_NAMES).toEqual(['empresarial', 'enterprise']);
  });

  it('charges annual amounts that equal 10 months of the monthly price', () => {
    for (const plan of CANONICAL_PLANS) {
      expect(plan.annualAmount).toBe(plan.amount * 10);
      expect(planAmountCents(plan, 'monthly')).toBe(plan.amount);
      expect(planAmountCents(plan, 'annual')).toBe(plan.annualAmount);
    }
  });

  it('stores the approved feature flags for each paid tier', () => {
    const byName = Object.fromEntries(
      CANONICAL_PLANS.map((plan) => [plan.name, plan.features]),
    );

    expect(byName.basico).toEqual(
      expect.arrayContaining([
        'sales',
        'customers',
        'products',
        'inventory',
        'suppliers',
        'purchase_orders',
      ]),
    );
    expect(byName.basico).not.toContain('basic_reports');
    expect(byName.basico).not.toContain('advanced_reports');
    expect(byName.basico).not.toContain('multiple_orgs');

    expect(byName.negocio).toEqual(
      expect.arrayContaining(['basic_reports', 'suppliers', 'purchase_orders']),
    );
    expect(byName.negocio).not.toContain('advanced_reports');
    expect(byName.negocio).not.toContain('multiple_orgs');

    expect(byName.profesional).toEqual(
      expect.arrayContaining(['advanced_reports', 'multiple_orgs']),
    );
    expect(byName.empresarial).toBeUndefined();
  });
});
