'use client';

import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { useI18n } from '@/i18n';
import { LivePosPreview } from './live-pos-preview';
import { landingEnter } from '../lib/landing-motion';

export function HeroSplit() {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();

  return (
    <section
      id="top"
      className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:items-center lg:gap-12 lg:px-10 lg:py-16"
    >
      <div>
        <motion.p
          className="mb-3 font-heading text-sm font-bold tracking-wide text-[#0F766E]"
          {...landingEnter(reduceMotion, 0.08)}
        >
          Cuadra
        </motion.p>
        <motion.h1
          className="font-heading text-4xl font-extrabold leading-[1.1] tracking-tight text-[#14201E] sm:text-5xl"
          {...landingEnter(reduceMotion, 0.16)}
        >
          {t('landing.hero.headline')}
        </motion.h1>
        <motion.p
          className="mt-4 max-w-md text-base leading-relaxed text-[#5B6764] sm:text-lg"
          {...landingEnter(reduceMotion, 0.26)}
        >
          {t('landing.hero.lead')}
        </motion.p>
        <motion.div className="mt-8 flex flex-wrap items-center gap-3" {...landingEnter(reduceMotion, 0.36)}>
          <Link
            href="/login"
            className="landing-btn-primary inline-flex items-center gap-2 rounded-2xl bg-[#0F766E] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0d675f]"
          >
            <span className="text-white">{t('landing.hero.ctaPrimary')}</span>
            <ArrowRight className="size-4 text-white" aria-hidden />
          </Link>
          <a
            href="#como-funciona"
            className="inline-flex items-center gap-2 rounded-2xl border border-[#E7E0D4] bg-white px-5 py-3 text-sm font-semibold text-[#14201E] transition-colors hover:border-[#0F766E]/40"
          >
            {t('landing.hero.ctaSecondary')}
          </a>
        </motion.div>
      </div>

      <motion.div {...landingEnter(reduceMotion, 0.28)}>
        <LivePosPreview />
      </motion.div>
    </section>
  );
}
