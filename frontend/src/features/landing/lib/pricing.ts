export type BillingInterval = 'monthly' | 'annual';

export const LANDING_PLANS = [
  {
    id: 'basico',
    monthlyUsd: 12,
    annualUsd: 120,
    highlighted: false,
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
    featureKeys: [
      'landing.pricing.profesional.f1',
      'landing.pricing.profesional.f2',
      'landing.pricing.profesional.f3',
      'landing.pricing.profesional.f4',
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
