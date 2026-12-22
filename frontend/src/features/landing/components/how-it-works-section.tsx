'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useI18n } from '@/i18n';
import { LandingCard } from './landing-card';
import { landingReveal } from '../lib/landing-motion';

const STEPS = [
  { num: '01', titleKey: 'landing.how.step1.title', descKey: 'landing.how.step1.desc', icon: 'rate' },
  { num: '02', titleKey: 'landing.how.step2.title', descKey: 'landing.how.step2.desc', icon: 'catalog' },
  { num: '03', titleKey: 'landing.how.step3.title', descKey: 'landing.how.step3.desc', icon: 'pos' },
  { num: '04', titleKey: 'landing.how.step4.title', descKey: 'landing.how.step4.desc', icon: 'close' },
] as const;

function StepIcon({ name }: { name: (typeof STEPS)[number]['icon'] }) {
  if (name === 'rate') {
    return (
      <svg viewBox="0 0 48 48" className="size-12" aria-hidden>
        <rect x="6" y="10" width="36" height="28" rx="8" fill="#FBF8F2" stroke="#0F766E" strokeWidth="2" />
        <path d="M14 24h8l3-6 4 12 3-6h8" fill="none" stroke="#0F766E" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === 'catalog') {
    return (
      <svg viewBox="0 0 48 48" className="size-12" aria-hidden>
        <rect x="8" y="8" width="14" height="14" rx="3" fill="#5EEAD4" />
        <rect x="26" y="8" width="14" height="14" rx="3" fill="#FBF8F2" stroke="#0F766E" strokeWidth="2" />
        <rect x="8" y="26" width="14" height="14" rx="3" fill="#FBF8F2" stroke="#0F766E" strokeWidth="2" />
        <rect x="26" y="26" width="14" height="14" rx="3" fill="#F2B33D" />
      </svg>
    );
  }
  if (name === 'pos') {
    return (
      <svg viewBox="0 0 48 48" className="size-12" aria-hidden>
        <rect x="8" y="12" width="32" height="24" rx="6" fill="#14201E" />
        <rect x="12" y="16" width="24" height="10" rx="2" fill="#5EEAD4" />
        <circle cx="18" cy="31" r="2" fill="#FBF8F2" />
        <circle cx="24" cy="31" r="2" fill="#FBF8F2" />
        <circle cx="30" cy="31" r="2" fill="#FBF8F2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className="size-12" aria-hidden>
      <circle cx="24" cy="24" r="14" fill="#15803D" />
      <path d="M17 24.5 22 29.5 32 18.5" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function HowItWorksSection() {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();

  return (
    <section id="como-funciona" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-10">
      <motion.div className="mb-10 max-w-xl" {...landingReveal(reduceMotion)}>
        <h2 className="font-heading text-3xl font-extrabold tracking-tight text-[#14201E]">
          {t('landing.how.title')}
        </h2>
        <p className="mt-3 text-[#5B6764]">{t('landing.how.subtitle')}</p>
      </motion.div>

      <ol className="relative grid gap-5 md:grid-cols-4">
        <svg
          className="pointer-events-none absolute top-10 right-8 left-8 hidden h-4 md:block"
          viewBox="0 0 100 8"
          preserveAspectRatio="none"
          aria-hidden
        >
          <motion.path
            d="M0 4 H100"
            fill="none"
            stroke="#0F766E"
            strokeWidth="1.5"
            strokeDasharray="3 3"
            initial={reduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: reduceMotion ? 0 : 0.9, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>
        {STEPS.map((step, index) => (
          <motion.li key={step.titleKey} {...landingReveal(reduceMotion, index * 0.1)}>
            <LandingCard className="relative h-full p-5">
              <StepIcon name={step.icon} />
              <span className="mt-4 block font-heading text-xs font-bold tracking-wide text-[#0F766E]">
                {step.num}
              </span>
              <h3 className="mt-2 font-heading text-lg font-bold text-[#14201E]">{t(step.titleKey)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5B6764]">{t(step.descKey)}</p>
            </LandingCard>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}
