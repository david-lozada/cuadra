'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useI18n } from '@/i18n';
import { AccessInfoTrigger } from './access-info-dialog';
import { LandingEntrarLink } from './landing-entrar-link';
import { landingReveal } from '../lib/landing-motion';

export function FinalCtaSection() {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();

  return (
    <section id="empezar" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-10">
      <motion.div {...landingReveal(reduceMotion)}>
        <div className="rounded-3xl border border-[#14B8A6]/40 bg-[#181B20] px-6 py-12 text-center sm:px-10">
          <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-[#14B8A6] uppercase">
            {t('landing.finalCta.eyebrow')}
          </p>
          <h2 className="font-heading text-3xl font-semibold tracking-tight text-[#F5F7FA]">
            {t('landing.finalCta.title')}
          </h2>
          <p className="mx-auto mt-3 max-w-md text-[#A1A8B3]">{t('landing.finalCta.subtitle')}</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <LandingEntrarLink className="landing-btn-brand inline-flex rounded-2xl bg-[#5EEAD4] px-6 py-3.5 text-sm font-semibold text-[#06201B] hover:bg-[#7af0dc]">
              <span className="text-[#06201B]">{t('landing.finalCta.cta')}</span>
            </LandingEntrarLink>
            <AccessInfoTrigger />
          </div>
        </div>
      </motion.div>
    </section>
  );
}
