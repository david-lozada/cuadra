import type { Plan } from '../models/billing.model';

export type BillingInterval = 'monthly' | 'annual';

export function planAmountCents(plan: Plan, interval: BillingInterval): number {
  if (interval === 'annual') {
    return Number(plan.annualAmount ?? 0);
  }
  return Number(plan.amount);
}

export function planAmountUsd(plan: Plan, interval: BillingInterval): number {
  return planAmountCents(plan, interval) / 100;
}
