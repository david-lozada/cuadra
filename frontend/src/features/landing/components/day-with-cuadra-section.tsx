'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useI18n } from '@/i18n';
import { landingReveal } from '../lib/landing-motion';

const MOMENTS = [
  {
    timeKey: 'landing.day.morning.time',
    titleKey: 'landing.day.morning.title',
    descKey: 'landing.day.morning.desc',
    tone: 'bg-[#FFF7E8] border-[#F2B33D]/40 text-[#14201E]',
  },
  {
    timeKey: 'landing.day.midday.time',
    titleKey: 'landing.day.midday.title',
    descKey: 'landing.day.midday.desc',
    tone: 'bg-white border-[#E7E0D4] text-[#14201E]',
  },
  {
    timeKey: 'landing.day.afternoon.time',
    titleKey: 'landing.day.afternoon.title',
    descKey: 'landing.day.afternoon.desc',
    tone: 'bg-[#F4F1EA] border-[#E7E0D4] text-[#14201E]',
  },
  {
    timeKey: 'landing.day.evening.time',
    titleKey: 'landing.day.evening.title',
    descKey: 'landing.day.evening.desc',
    tone: 'bg-[#1E293B] border-[#334155] text-[#F8FAFC]',
  },
] as const;

export function DayWithCuadraSection() {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-10">
      <motion.div className="mb-10 max-w-xl" {...landingReveal(reduceMotion)}>
        <h2 className="font-heading text-3xl font-extrabold tracking-tight text-[#14201E]">
          {t('landing.day.title')}
        </h2>
        <p className="mt-3 text-[#5B6764]">{t('landing.day.subtitle')}</p>
      </motion.div>

      <ol className="grid gap-4 md:grid-cols-4">
        {MOMENTS.map((moment, index) => (
          <motion.li key={moment.timeKey} {...landingReveal(reduceMotion, index * 0.1)}>
            <article className={`h-full rounded-2xl border p-5 ${moment.tone}`}>
              <p className="font-heading text-sm font-bold tabular-nums">{t(moment.timeKey)}</p>
              <h3 className="mt-3 font-heading text-lg font-bold">{t(moment.titleKey)}</h3>
              <p className="mt-2 text-sm leading-relaxed opacity-80">{t(moment.descKey)}</p>
            </article>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}
