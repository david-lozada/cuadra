export const PLAN_NAMES = {
  BASICO: 'basico',
  NEGOCIO: 'negocio',
  PROFESIONAL: 'profesional',
  EMPRESARIAL: 'empresarial',
} as const;

export type CanonicalPlanName = (typeof PLAN_NAMES)[keyof typeof PLAN_NAMES];

/** Legacy slugs remain valid so cached snapshots and older rows keep working. */
export const PLAN_ORDER: Record<string, number> = {
  free: 0,
  Free: 0,
  basico: 0,
  starter: 1,
  negocio: 1,
  professional: 2,
  profesional: 2,
  enterprise: 3,
  empresarial: 3,
};

export const LEGACY_PLAN_ALIASES: Record<string, CanonicalPlanName> = {
  free: PLAN_NAMES.BASICO,
  Free: PLAN_NAMES.BASICO,
  starter: PLAN_NAMES.NEGOCIO,
  professional: PLAN_NAMES.PROFESIONAL,
  enterprise: PLAN_NAMES.EMPRESARIAL,
};

export const BILLING_INTERVAL = {
  MONTHLY: 'monthly',
  ANNUAL: 'annual',
} as const;

export type BillingInterval =
  (typeof BILLING_INTERVAL)[keyof typeof BILLING_INTERVAL];

export interface CanonicalPlanDefinition {
  name: CanonicalPlanName;
  legacyNames: string[];
  label: string;
  amount: number;
  annualAmount: number;
  maxUsers: number;
  /** Null means unlimited cash registers. */
  maxCashRegisters: number | null;
  features: string[];
}

export const CANONICAL_PLANS: CanonicalPlanDefinition[] = [
  {
    name: PLAN_NAMES.BASICO,
    legacyNames: ['free', 'Free'],
    label: 'Básico',
    amount: 1200,
    annualAmount: 12000,
    maxUsers: 2,
    maxCashRegisters: 1,
    features: [
      'basic_auth',
      'multi_currency',
      'sales',
      'inventory',
      'customers',
      'products',
      'suppliers',
      'purchase_orders',
      'export',
    ],
  },
  {
    name: PLAN_NAMES.NEGOCIO,
    legacyNames: ['starter'],
    label: 'Negocio',
    amount: 2900,
    annualAmount: 29000,
    maxUsers: 10,
    maxCashRegisters: 3,
    features: [
      'basic_auth',
      'multi_currency',
      'basic_reports',
      'sales',
      'inventory',
      'customers',
      'products',
      'suppliers',
      'purchase_orders',
      'export',
    ],
  },
  {
    name: PLAN_NAMES.PROFESIONAL,
    legacyNames: ['professional'],
    label: 'Profesional',
    amount: 5900,
    annualAmount: 59000,
    maxUsers: 50,
    maxCashRegisters: null,
    features: [
      'basic_auth',
      'multi_currency',
      'basic_reports',
      'advanced_reports',
      'sales',
      'inventory',
      'customers',
      'products',
      'suppliers',
      'purchase_orders',
      'export',
      'multiple_orgs',
      'api_access',
      'audit_log',
    ],
  },
  {
    name: PLAN_NAMES.EMPRESARIAL,
    legacyNames: ['enterprise'],
    label: 'Empresarial',
    amount: 14900,
    annualAmount: 149000,
    maxUsers: 999,
    maxCashRegisters: null,
    features: [
      'basic_auth',
      'multi_currency',
      'basic_reports',
      'advanced_reports',
      'sales',
      'inventory',
      'customers',
      'products',
      'suppliers',
      'purchase_orders',
      'export',
      'multiple_orgs',
      'api_access',
      'audit_log',
      'white_label',
      'priority_support',
    ],
  },
];

export function canonicalPlanName(
  name: string | null | undefined,
): CanonicalPlanName | undefined {
  if (!name) return undefined;
  if ((Object.values(PLAN_NAMES) as string[]).includes(name)) {
    return name as CanonicalPlanName;
  }
  return LEGACY_PLAN_ALIASES[name];
}

export function isBasicoPlan(name: string | null | undefined): boolean {
  return canonicalPlanName(name) === PLAN_NAMES.BASICO;
}

export function planAmountCents(
  plan: { amount: unknown; annualAmount?: unknown },
  interval: BillingInterval,
): number {
  if (interval === BILLING_INTERVAL.ANNUAL) {
    if (plan.annualAmount == null) {
      throw new Error('PLAN.ANNUAL_AMOUNT_MISSING');
    }
    return Number(plan.annualAmount);
  }
  return Number(plan.amount);
}
