import { describe, expect, it } from 'vitest';
import {
  LANDING_PLANS,
  annualMonthlyEquivalent,
  planDisplayPrice,
} from '../pricing';

describe('landing pricing', () => {
  it('exposes the four paid tiers with annual prices equal to 10 months', () => {
    expect(LANDING_PLANS.map((plan) => plan.id)).toEqual([
      'basico',
      'negocio',
      'profesional',
      'empresarial',
    ]);
    for (const plan of LANDING_PLANS) {
      expect(plan.annualUsd).toBe(plan.monthlyUsd * 10);
    }
  });

  it('switches displayed price between monthly and annual', () => {
    const basico = LANDING_PLANS[0];
    expect(planDisplayPrice(basico, 'monthly')).toBe(12);
    expect(planDisplayPrice(basico, 'annual')).toBe(120);
    expect(annualMonthlyEquivalent(120)).toBe(10);
  });
});
