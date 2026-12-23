const PLAN_FEATURE_KEYS: Record<string, string[]> = {
  basico: [
    'landing.pricing.basico.f1',
    'landing.pricing.basico.f2',
    'landing.pricing.basico.f3',
    'landing.pricing.basico.f4',
  ],
  free: [
    'landing.pricing.basico.f1',
    'landing.pricing.basico.f2',
    'landing.pricing.basico.f3',
    'landing.pricing.basico.f4',
  ],
  negocio: [
    'landing.pricing.negocio.f1',
    'landing.pricing.negocio.f2',
    'landing.pricing.negocio.f3',
    'landing.pricing.negocio.f4',
  ],
  starter: [
    'landing.pricing.negocio.f1',
    'landing.pricing.negocio.f2',
    'landing.pricing.negocio.f3',
    'landing.pricing.negocio.f4',
  ],
  profesional: [
    'landing.pricing.profesional.f1',
    'landing.pricing.profesional.f2',
    'landing.pricing.profesional.f3',
    'landing.pricing.profesional.f4',
  ],
  professional: [
    'landing.pricing.profesional.f1',
    'landing.pricing.profesional.f2',
    'landing.pricing.profesional.f3',
    'landing.pricing.profesional.f4',
  ],
};

export function planFeatureCopyKeys(planName: string | null | undefined): string[] {
  if (!planName) return [];
  return PLAN_FEATURE_KEYS[planName] ?? [];
}
