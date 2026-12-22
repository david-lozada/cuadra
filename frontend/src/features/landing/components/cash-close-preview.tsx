'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { useI18n } from '@/i18n';
import { LANDING_EASE } from '../lib/landing-motion';

const METHODS = [
  'landing.bento.cash.cashBs',
  'landing.bento.cash.cashUsd',
  'landing.bento.cash.pagoMovil',
  'landing.bento.cash.pos',
] as const;

export function CashClosePreview() {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();
  const [checkedCount, setCheckedCount] = useState(reduceMotion ? METHODS.length : 0);
  const [runId, setRunId] = useState(0);

  useEffect(() => {
    if (reduceMotion) {
      setCheckedCount(METHODS.length);
      return;
    }

    setCheckedCount(0);
    const timers = METHODS.map((_, index) =>
      window.setTimeout(() => setCheckedCount(index + 1), 280 + index * 220),
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [reduceMotion, runId]);

  const balanced = checkedCount >= METHODS.length;

  return (
    <div className="rounded-xl border border-[#E7E0D4] bg-[#FBF8F2] p-3">
      <ul className="space-y-2">
        {METHODS.map((key, index) => {
          const checked = index < checkedCount;
          return (
            <li key={key} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-[#14201E]">{t(key)}</span>
              <motion.span
                className={`grid size-6 place-items-center rounded-full ${
                  checked ? 'bg-[#15803D] text-white' : 'border border-[#E7E0D4] bg-white text-transparent'
                }`}
                initial={false}
                animate={reduceMotion ? { scale: 1 } : { scale: checked ? 1 : 0.92 }}
                transition={{ duration: reduceMotion ? 0 : 0.35, ease: LANDING_EASE }}
                aria-hidden
              >
                <Check className="size-3.5" />
              </motion.span>
            </li>
          );
        })}
      </ul>

      <div className="mt-3 min-h-[2.25rem]">
        {balanced && (
          <motion.p
            className="rounded-lg bg-[#15803D] px-3 py-2 text-center text-xs font-semibold text-white"
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.45, ease: LANDING_EASE }}
          >
            ✓ {t('landing.bento.cash.balanced')}
          </motion.p>
        )}
      </div>

      <button
        type="button"
        className="mt-3 text-xs font-semibold text-[#0F766E] underline-offset-2 hover:underline"
        onClick={() => setRunId((value) => value + 1)}
      >
        {t('landing.bento.cash.replay')}
      </button>
    </div>
  );
}
