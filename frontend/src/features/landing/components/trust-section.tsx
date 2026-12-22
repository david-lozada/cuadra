'use client';

import { motion, useReducedMotion } from 'motion/react';
import { Cloud, History, WifiOff } from 'lucide-react';
import { useI18n } from '@/i18n';
import { LandingCard } from './landing-card';
import { LandingSectionHeader } from './landing-section-header';
import { LANDING_STAGGER, landingReveal } from '../lib/landing-motion';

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
      <LandingSectionHeader
        eyebrow={t('landing.trust.eyebrow')}
        title={t('landing.trust.title')}
        subtitle={t('landing.trust.subtitle')}
      />
      <div className="grid gap-4 md:grid-cols-3">
        {ITEMS.map((item, index) => {
          const Icon = item.icon;
          return (
            <motion.div key={item.titleKey} {...landingReveal(reduceMotion, index * LANDING_STAGGER)}>
              <LandingCard className="h-full p-5">
                <div className="grid size-10 place-items-center rounded-xl border border-[#14B8A6]/40 bg-[#132B2B] text-[#5EEAD4]">
                  <Icon className="size-5" aria-hidden />
                </div>
                <h3 className="mt-4 font-heading text-base font-semibold text-[#F5F7FA]">{t(item.titleKey)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#9CA3AF]">{t(item.descKey)}</p>
              </LandingCard>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
