import { describe, expect, it } from 'vitest';
import { planAmountUsd } from '../plan-price';
import type { Plan } from '../../models/billing.model';

const plan: Plan = {
  id: 'p1',
  name: 'negocio',
  label: 'Negocio',
  amount: 2900,
  annualAmount: 29000,
  currency: 'usd',
  interval: 'monthly',
  features: '[]',
  maxUsers: 10,
  isActive: true,
};

describe('planAmountUsd', () => {
  it('returns monthly and annual USD amounts from cents', () => {
    expect(planAmountUsd(plan, 'monthly')).toBe(29);
    expect(planAmountUsd(plan, 'annual')).toBe(290);
  });
});
