'use client';

import { useRef, useState } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useI18n } from '@/i18n';
import { LandingSectionHeader } from './landing-section-header';
import { LANDING_STAGGER, landingReveal } from '../lib/landing-motion';
import { cn } from '@/lib/utils';

const MOMENTS = [
  {
    timeKey: 'landing.day.morning.time',
    titleKey: 'landing.day.morning.title',
    descKey: 'landing.day.morning.desc',
  },
  {
    timeKey: 'landing.day.midday.time',
    titleKey: 'landing.day.midday.title',
    descKey: 'landing.day.midday.desc',
  },
  {
    timeKey: 'landing.day.afternoon.time',
    titleKey: 'landing.day.afternoon.title',
    descKey: 'landing.day.afternoon.desc',
  },
  {
    timeKey: 'landing.day.evening.time',
    titleKey: 'landing.day.evening.title',
    descKey: 'landing.day.evening.desc',
  },
] as const;

export function DayWithCuadraSection() {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();
  const listRef = useRef<HTMLOListElement>(null);
  const [activeIndex, setActiveIndex] = useState(reduceMotion ? MOMENTS.length - 1 : 0);
  const { scrollYProgress } = useScroll({
    target: listRef,
    offset: ['start 0.78', 'end 0.42'],
  });
  const scaleY = useTransform(scrollYProgress, [0, 1], [0, 1]);

  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    if (reduceMotion) return;
    const next = Math.min(MOMENTS.length - 1, Math.max(0, Math.round(value * (MOMENTS.length - 1))));
    setActiveIndex(next);
  });

  return (
    <section id="un-dia" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-10">
      <LandingSectionHeader
        eyebrow={t('landing.day.eyebrow')}
        title={t('landing.day.title')}
        subtitle={t('landing.day.subtitle')}
      />

      <ol ref={listRef} className="relative space-y-4 pl-8">
        <span className="absolute top-3 bottom-3 left-[11px] w-px bg-white/[0.08]" aria-hidden />
        <motion.span
          className="absolute top-3 bottom-3 left-[11px] w-px origin-top bg-[#14B8A6]"
          style={{ scaleY: reduceMotion ? 1 : scaleY }}
          aria-hidden
        />
        {MOMENTS.map((moment, index) => {
          const active = reduceMotion || index <= activeIndex;
          return (
            <motion.li
              key={moment.timeKey}
              className="relative"
              {...landingReveal(reduceMotion, index * LANDING_STAGGER)}
            >
              <span
                className={cn(
                  'absolute top-6 -left-8 grid size-[22px] place-items-center rounded-full border',
                  active
                    ? 'border-[#14B8A6] bg-[#14B8A6] text-[#06201B]'
                    : 'border-white/[0.08] bg-[#181B20] text-[#9CA3AF]',
                )}
                aria-hidden
              >
                <span className="size-1.5 rounded-full bg-current" />
              </span>
              <article
                className={cn(
                  'rounded-2xl border p-5',
                  active
                    ? 'border-[#14B8A6]/40 bg-[#181B20]'
                    : 'border-white/[0.08] bg-[#181B20]',
                )}
              >
                <p className="font-mono text-sm font-medium tabular-nums text-[#14B8A6]" data-numeric>
                  {t(moment.timeKey)}
                </p>
                <h3 className="mt-3 font-heading text-lg font-semibold text-[#F5F7FA]">{t(moment.titleKey)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#9CA3AF]">{t(moment.descKey)}</p>
              </article>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}
