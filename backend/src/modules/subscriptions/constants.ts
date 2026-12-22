export const SUBSCRIPTION_STATUS = {
  INACTIVE: 'inactive',
  TRIALING: 'trialing',
  ACTIVE: 'active',
  PAST_DUE: 'past_due',
} as const;

export const GRACE_PERIOD_DAYS = 7;
export const SUBSCRIPTION_DURATION_DAYS = 30;
export const ANNUAL_SUBSCRIPTION_DURATION_DAYS = 365;
export const TRIAL_DURATION_DAYS = 14;
export const DAY_MS = 86_400_000;

export function addDays(from: Date, days: number): Date {
  return new Date(from.getTime() + days * DAY_MS);
}

export function trialExpiry(from = new Date()): Date {
  return addDays(from, TRIAL_DURATION_DAYS);
}

export function paidPeriodDays(interval: string | null | undefined): number {
  return interval === 'annual' || interval === 'year'
    ? ANNUAL_SUBSCRIPTION_DURATION_DAYS
    : SUBSCRIPTION_DURATION_DAYS;
}
