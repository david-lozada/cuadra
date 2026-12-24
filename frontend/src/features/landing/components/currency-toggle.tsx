'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import type { DemoCurrency } from '../lib/landing-demo';
import { LANDING_SPRING } from '../lib/landing-motion';

export function CurrencyToggle({
  value,
  onChange,
}: {
  value: DemoCurrency;
  onChange: (currency: DemoCurrency) => void;
}) {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();

  return (
    <div
      className="relative inline-flex rounded-full border border-white/[0.08] bg-[#111315] p-1"
      role="group"
      aria-label={t('landing.pos.previewLabel')}
    >
      <motion.span
        className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full bg-[#14B8A6]"
        animate={{ transform: value === 'USD' ? 'translateX(0%)' : 'translateX(100%)' }}
        transition={reduceMotion ? { duration: 0 } : LANDING_SPRING}
        aria-hidden
      />
      {(['USD', 'VES'] as const).map((currency) => (
        <button
          key={currency}
          type="button"
          className={cn(
            'relative z-10 min-w-14 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
            value === currency ? 'text-[#06201B]' : 'text-[#9CA3AF]',
          )}
          aria-pressed={value === currency}
          aria-label={
            currency === 'USD'
              ? `${t('landing.pos.usd')}, ${t('landing.pos.showUsd')}`
              : `${t('landing.pos.ves')}, ${t('landing.pos.showVes')}`
          }
          onClick={() => onChange(currency)}
        >
          {currency === 'USD' ? t('landing.pos.usd') : t('landing.pos.ves')}
        </button>
      ))}
    </div>
  );
}
