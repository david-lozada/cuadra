import type { PlanTier } from '@/lib/plan/plan-level';

export interface PlanGatedRoute {
  path: string;
  requiredPlan: PlanTier;
  titleKey: string;
}

/** Longest-prefix match so `/settings/payments/transactions` wins over `/settings`. */
export const PLAN_GATED_ROUTES: PlanGatedRoute[] = [
  { path: '/batches', requiredPlan: 'negocio', titleKey: 'nav.batches' },
  { path: '/exchange-rates', requiredPlan: 'negocio', titleKey: 'nav.exchangeRates' },
  { path: '/reports', requiredPlan: 'negocio', titleKey: 'nav.reports' },
  { path: '/accounts-payable', requiredPlan: 'negocio', titleKey: 'nav.accountsPayable' },
  { path: '/companies', requiredPlan: 'profesional', titleKey: 'nav.companies' },
  { path: '/assistant', requiredPlan: 'profesional', titleKey: 'nav.assistant' },
  {
    path: '/settings/payments/transactions',
    requiredPlan: 'profesional',
    titleKey: 'nav.transactions',
  },
];

export function planGateForPath(pathname: string): PlanGatedRoute | undefined {
  return [...PLAN_GATED_ROUTES]
    .sort((a, b) => b.path.length - a.path.length)
    .find((route) => pathname === route.path || pathname.startsWith(`${route.path}/`));
}

export function planDisplayName(plan: PlanTier): string {
  switch (plan) {
    case 'negocio':
    case 'starter':
      return 'Negocio';
    case 'profesional':
    case 'professional':
      return 'Profesional';
    case 'empresarial':
    case 'enterprise':
      return 'Empresarial';
    default:
      return 'Básico';
  }
}
