export type BillingInterval = 'monthly' | 'annual';

export const LANDING_PLANS = [
  {
    id: 'basico',
    monthlyUsd: 12,
    annualUsd: 120,
    highlighted: false,
    contactSales: false,
    featureKeys: [
      'landing.pricing.basico.f1',
      'landing.pricing.basico.f2',
      'landing.pricing.basico.f3',
      'landing.pricing.basico.f4',
    ],
  },
  {
    id: 'negocio',
    monthlyUsd: 29,
    annualUsd: 290,
    highlighted: false,
    contactSales: false,
    featureKeys: [
      'landing.pricing.negocio.f1',
      'landing.pricing.negocio.f2',
      'landing.pricing.negocio.f3',
      'landing.pricing.negocio.f4',
    ],
  },
  {
    id: 'profesional',
    monthlyUsd: 59,
    annualUsd: 590,
    highlighted: true,
    contactSales: false,
    featureKeys: [
      'landing.pricing.profesional.f1',
      'landing.pricing.profesional.f2',
      'landing.pricing.profesional.f3',
      'landing.pricing.profesional.f4',
    ],
  },
  {
    id: 'empresarial',
    monthlyUsd: 149,
    annualUsd: 1490,
    highlighted: false,
    contactSales: true,
    featureKeys: [
      'landing.pricing.empresarial.f1',
      'landing.pricing.empresarial.f2',
      'landing.pricing.empresarial.f3',
      'landing.pricing.empresarial.f4',
    ],
  },
] as const;

export function planDisplayPrice(
  plan: { monthlyUsd: number; annualUsd: number },
  interval: BillingInterval,
): number {
  return interval === 'annual' ? plan.annualUsd : plan.monthlyUsd;
}

export function annualMonthlyEquivalent(annualUsd: number): number {
  return annualUsd / 12;
}
