'use client';

import { motion, useReducedMotion } from 'motion/react';
import { Cloud, History, WifiOff } from 'lucide-react';
import { useI18n } from '@/i18n';
import { LandingCard } from './landing-card';
import { landingReveal } from '../lib/landing-motion';

const ITEMS = [
  { icon: WifiOff, titleKey: 'landing.trust.offline.title', descKey: 'landing.trust.offline.desc' },
  { icon: History, titleKey: 'landing.trust.trace.title', descKey: 'landing.trust.trace.desc' },
  { icon: Cloud, titleKey: 'landing.trust.cloud.title', descKey: 'landing.trust.cloud.desc' },
] as const;

export function TrustSection() {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-10">
      <motion.div className="mb-10 max-w-xl" {...landingReveal(reduceMotion)}>
        <h2 className="font-heading text-3xl font-extrabold tracking-tight text-[#14201E]">
          {t('landing.trust.title')}
        </h2>
        <p className="mt-3 text-[#5B6764]">{t('landing.trust.subtitle')}</p>
      </motion.div>
      <div className="grid gap-4 md:grid-cols-3">
        {ITEMS.map((item, index) => {
          const Icon = item.icon;
          return (
            <motion.div key={item.titleKey} {...landingReveal(reduceMotion, index * 0.1)}>
              <LandingCard className="h-full p-5">
                <div className="grid size-10 place-items-center rounded-xl bg-[#0F766E]/10 text-[#0F766E]">
                  <Icon className="size-5" aria-hidden />
                </div>
                <h3 className="mt-4 font-heading text-base font-bold text-[#14201E]">{t(item.titleKey)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5B6764]">{t(item.descKey)}</p>
              </LandingCard>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
