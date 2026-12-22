'use client';

import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { useI18n } from '@/i18n';
import { LivePosPreview } from './live-pos-preview';
import { AccessInfoTrigger } from './access-info-dialog';
import { LandingEntrarLink } from './landing-entrar-link';
import { landingEnter } from '../lib/landing-motion';

export function HeroSplit() {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();

  return (
    <section
      id="top"
      className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-center lg:gap-12 lg:px-10 lg:py-16"
    >
      <div>
        <motion.p
          className="mb-3 text-xs font-semibold tracking-[0.18em] text-[#14B8A6] uppercase"
          {...landingEnter(reduceMotion, 0.08)}
        >
          {t('landing.hero.eyebrow')}
        </motion.p>
        <motion.h1
          className="font-heading text-4xl font-semibold leading-[1.08] tracking-tight text-[#F5F7FA] sm:text-5xl"
          {...landingEnter(reduceMotion, 0.16)}
        >
          {t('landing.hero.sloganLead')}{' '}
          <span className="text-[#5EEAD4]">{t('landing.hero.sloganHighlight')}</span>
        </motion.h1>
        <motion.p
          className="mt-4 max-w-md text-base leading-relaxed text-[#A1A8B3] sm:text-lg"
          {...landingEnter(reduceMotion, 0.26)}
        >
          {t('landing.hero.lead')}
        </motion.p>
        <motion.div className="mt-8 flex flex-wrap items-center gap-3" {...landingEnter(reduceMotion, 0.36)}>
          <LandingEntrarLink className="landing-btn-primary inline-flex items-center gap-2 rounded-2xl bg-[#14B8A6] px-5 py-3 text-sm font-semibold text-[#06201B] hover:bg-[#2dd4bf]">
            <span className="text-[#06201B]">{t('landing.hero.ctaPrimary')}</span>
            <ArrowRight className="size-4 text-[#06201B]" aria-hidden />
          </LandingEntrarLink>
          <a
            href="#como-funciona"
            className="inline-flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#181B20] px-5 py-3 text-sm font-semibold text-[#F5F7FA] transition-colors hover:border-[#14B8A6]/40"
          >
            {t('landing.hero.ctaSecondary')}
          </a>
          <AccessInfoTrigger />
        </motion.div>
      </div>

      <motion.div {...landingEnter(reduceMotion, 0.28)}>
        <LivePosPreview />
      </motion.div>
    </section>
  );
}
