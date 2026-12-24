'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { useI18n } from '@/i18n';
import { LANDING_EASE } from '../lib/landing-motion';

const METHODS = [
  { key: 'landing.bento.cash.cashBs', amount: 'Bs. 18.420,00' },
  { key: 'landing.bento.cash.cashUsd', amount: '$164,00' },
  { key: 'landing.bento.cash.pagoMovil', amount: 'Bs. 9.860,50' },
  { key: 'landing.bento.cash.pos', amount: '$92,40' },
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
    <div className="rounded-xl border border-white/[0.08] bg-[#1D2128] p-3">
      <ul className="space-y-2">
        {METHODS.map((method, index) => {
          const checked = index < checkedCount;
          return (
            <li key={method.key} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-[#F5F7FA]">{t(method.key)}</span>
              <span className="flex items-center gap-2">
                <span className="font-mono text-xs tabular-nums text-[#A1A8B3]" data-numeric>
                  {method.amount}
                </span>
                <motion.span
                  className={`grid size-6 place-items-center rounded-full ${
                    checked
                      ? 'bg-[#14B8A6] text-[#06201B]'
                      : 'border border-white/[0.08] bg-[#111315] text-transparent'
                  }`}
                  initial={false}
                  animate={reduceMotion ? { transform: 'scale(1)' } : { transform: checked ? 'scale(1)' : 'scale(0.92)' }}
                  transition={{ duration: reduceMotion ? 0 : 0.35, ease: LANDING_EASE }}
                  aria-hidden
                >
                  <Check className="size-3.5" />
                </motion.span>
              </span>
            </li>
          );
        })}
      </ul>

      <div className="mt-3 min-h-[2.25rem]">
        {balanced && (
          <motion.p
            className="rounded-lg border border-[#14B8A6]/40 bg-[#132B2B] px-3 py-2 text-center text-xs font-semibold text-[#5EEAD4]"
            initial={reduceMotion ? false : { opacity: 0, transform: 'translateY(8px)' }}
            animate={{ opacity: 1, transform: 'translateY(0px)' }}
            transition={{ duration: reduceMotion ? 0 : 0.45, ease: LANDING_EASE }}
          >
            ✓ {t('landing.bento.cash.balanced')}
          </motion.p>
        )}
      </div>

      <button
        type="button"
        className="mt-3 text-xs font-semibold text-[#14B8A6] underline-offset-2 hover:underline"
        onClick={() => setRunId((value) => value + 1)}
      >
        {t('landing.bento.cash.replay')}
      </button>
    </div>
  );
}
