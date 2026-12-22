'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { useI18n } from '@/i18n';
import { LandingCard } from './landing-card';
import { LandingSectionHeader } from './landing-section-header';
import { AccessInfoTrigger } from './access-info-dialog';
import { LandingEntrarLink } from './landing-entrar-link';
import { cn } from '@/lib/utils';
import { LANDING_STAGGER, landingReveal } from '../lib/landing-motion';
import {
  LANDING_PLANS,
  annualMonthlyEquivalent,
  planDisplayPrice,
  type BillingInterval,
} from '../lib/pricing';

export function PricingSection() {
  const { t, tp } = useI18n();
  const reduceMotion = useReducedMotion();
  const [interval, setInterval] = useState<BillingInterval>('monthly');

  return (
    <section id="precios" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-10">
      <LandingSectionHeader
        eyebrow={t('landing.pricing.eyebrow')}
        title={t('landing.pricing.title')}
        subtitle={t('landing.pricing.subtitle')}
      />

      <p className="mb-6 text-center text-sm font-medium text-[#5EEAD4]">
        {t('landing.pricing.trialNote')}
      </p>

      <div className="mb-8 flex justify-center">
        <div
          className="inline-flex rounded-2xl border border-white/[0.08] bg-[#181B20] p-1"
          role="group"
          aria-label={t('landing.pricing.intervalAria')}
        >
          <button
            type="button"
            onClick={() => setInterval('monthly')}
            className={cn(
              'rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
              interval === 'monthly'
                ? 'bg-[#14B8A6] text-[#06201B]'
                : 'text-[#9CA3AF] hover:text-[#F5F7FA]',
            )}
            aria-pressed={interval === 'monthly'}
          >
            {t('landing.pricing.monthly')}
          </button>
          <button
            type="button"
            onClick={() => setInterval('annual')}
            className={cn(
              'rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
              interval === 'annual'
                ? 'bg-[#14B8A6] text-[#06201B]'
                : 'text-[#9CA3AF] hover:text-[#F5F7FA]',
            )}
            aria-pressed={interval === 'annual'}
          >
            {t('landing.pricing.annual')}
          </button>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {LANDING_PLANS.map((plan, index) => {
          const price = planDisplayPrice(plan, interval);
          const periodKey =
            interval === 'annual' ? 'landing.pricing.perYear' : 'landing.pricing.perMonth';

          return (
            <motion.div key={plan.id} {...landingReveal(reduceMotion, index * LANDING_STAGGER)}>
              <LandingCard
                className={cn(
                  'flex h-full flex-col p-6',
                  plan.highlighted && 'border-[#14B8A6]/40 bg-[#132B2B]',
                )}
              >
                {plan.highlighted && (
                  <span className="mb-3 inline-flex w-fit rounded-full border border-[#14B8A6]/40 bg-[#14B8A6] px-2.5 py-0.5 text-xs font-semibold text-[#06201B]">
                    {t('landing.pricing.popular')}
                  </span>
                )}
                <h3 className="font-heading text-xl font-semibold text-[#F5F7FA]">
                  {t(`landing.pricing.${plan.id}.name`)}
                </h3>
                <p className="mt-1 text-sm text-[#9CA3AF]">{t(`landing.pricing.${plan.id}.desc`)}</p>
                <div className="mt-4">
                  {plan.contactSales && (
                    <p className="text-sm font-medium text-[#9CA3AF]">{t('landing.pricing.from')}</p>
                  )}
                  <p className="whitespace-nowrap font-heading text-3xl font-semibold tabular-nums text-[#F5F7FA]" data-numeric>
                    ${price.toLocaleString('en-US')}
                    <span className="ml-1 text-sm font-medium text-[#9CA3AF]">{t(periodKey)}</span>
                  </p>
                </div>
                {interval === 'annual' && (
                  <p className="mt-1 text-xs text-[#9CA3AF]">
                    {tp('landing.pricing.annualEquivalent', {
                      amount: `$${annualMonthlyEquivalent(plan.annualUsd).toFixed(0)}`,
                    })}
                  </p>
                )}
                <ul className="mt-5 flex-1 space-y-2.5">
                  {plan.featureKeys.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm text-[#F5F7FA]">
                      <Check className="mt-0.5 size-4 shrink-0 text-[#5EEAD4]" aria-hidden />
                      {t(feature)}
                    </li>
                  ))}
                </ul>
                {plan.contactSales ? (
                  <Link
                    href="/login"
                    className="mt-6 inline-flex justify-center rounded-2xl border border-white/[0.08] bg-[#1D2128] px-4 py-3 text-sm font-semibold text-[#F5F7FA] hover:border-[#14B8A6]/40"
                  >
                    {t('landing.pricing.contactSales')}
                  </Link>
                ) : (
                  <LandingEntrarLink
                    className={cn(
                      'mt-6 inline-flex justify-center rounded-2xl px-4 py-3 text-sm font-semibold',
                      plan.highlighted
                        ? 'landing-btn-primary bg-[#14B8A6] text-[#06201B] hover:bg-[#2dd4bf]'
                        : 'border border-white/[0.08] bg-[#1D2128] text-[#F5F7FA] hover:border-[#14B8A6]/40',
                    )}
                  >
                    <span className={plan.highlighted ? 'text-[#06201B]' : undefined}>
                      {t('landing.pricing.cta')}
                    </span>
                  </LandingEntrarLink>
                )}
              </LandingCard>
            </motion.div>
          );
        })}
      </div>
      <p className="mt-6 text-center text-sm text-[#9CA3AF]">{t('landing.pricing.enterpriseNote')}</p>
      <div className="mt-6 flex justify-center">
        <AccessInfoTrigger />
      </div>
    </section>
  );
}
