import { parsePlanFeatures } from '@/lib/parse-features';

export const PLAN_FEATURE_KEYS = [
  'basic_auth',
  'multi_currency',
  'basic_reports',
  'advanced_reports',
  'sales',
  'inventory',
  'customers',
  'suppliers',
  'products',
  'purchase_orders',
  'export',
  'api_access',
  'audit_log',
  'multiple_orgs',
  'white_label',
  'priority_support',
] as const;

export type PlanFeatureKey = (typeof PLAN_FEATURE_KEYS)[number];

export const PLAN_CURRENCIES = ['usd', 'ves'] as const;
export const PLAN_INTERVALS = ['monthly', 'month', 'annual', 'yearly', 'year', 'lifetime'] as const;

export function centsToDollarInput(cents: unknown): string {
  const value = Number(cents ?? 0);
  if (!Number.isFinite(value)) return '0.00';
  return (value / 100).toFixed(2);
}

export function formatPlanAmount(cents: unknown, currency = 'usd'): string {
  const amount = centsToDollarInput(cents);
  return `${amount} ${currency.toUpperCase()}`;
}

export function dollarInputToCents(value: string | number): number {
  const amount = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

export function splitPlanFeatures(features: string | null | undefined): {
  known: string[];
  unknown: string[];
} {
  const parsed = parsePlanFeatures(features);
  const knownSet = new Set<string>(PLAN_FEATURE_KEYS);
  return {
    known: parsed.filter((feature) => knownSet.has(feature)),
    unknown: parsed.filter((feature) => !knownSet.has(feature)),
  };
}

export function serializePlanFeatures(selected: string[]): string {
  return JSON.stringify([...new Set(selected)]);
}

export function translateOrFallback(
  t: (key: string) => string,
  key: string,
  fallback: string,
): string {
  const label = t(key);
  return label === key ? fallback : label;
}
