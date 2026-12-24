'use client';

import { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { LandingSectionHeader } from './landing-section-header';

const FAQ_KEYS = ['offline', 'pricing', 'pagoMovil', 'devices', 'sync', 'support'] as const;

export function FaqSection() {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState<string | null>('offline');

  return (
    <section id="faq" className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-10">
      <LandingSectionHeader
        eyebrow={t('landing.faq.eyebrow')}
        title={t('landing.faq.title')}
        subtitle={t('landing.faq.subtitle')}
        align="center"
      />

      <div className="space-y-3">
        {FAQ_KEYS.map((key) => {
          const isOpen = open === key;
          return (
            <div
              key={key}
              className={cn(
                'rounded-2xl border bg-[#181B20]',
                isOpen ? 'border-[#14B8A6]/40' : 'border-white/[0.08]',
              )}
            >
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : key)}
              >
                <span className="font-heading text-sm font-semibold text-[#F5F7FA] sm:text-base">
                  {t(`landing.faq.${key}.q`)}
                </span>
                <ChevronDown
                  className={cn(
                    'size-5 shrink-0 text-[#9CA3AF] transition-transform duration-200 motion-reduce:transition-none',
                    isOpen && 'rotate-180 text-[#14B8A6]',
                  )}
                  aria-hidden
                />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.25 }}
                    className="overflow-hidden"
                  >
                    <p className="px-5 pb-4 text-sm leading-relaxed text-[#9CA3AF]">
                      {t(`landing.faq.${key}.a`)}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
}
