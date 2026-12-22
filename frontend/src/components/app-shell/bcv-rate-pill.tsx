'use client';

import { useI18n } from '@/i18n';
import { formatBcvDelta, formatBcvRate } from '@/lib/exchange/format-bcv';
import { useLatestBcvRate } from './use-latest-bcv-rate';

export function BcvRatePill() {
  const { t } = useI18n();
  const { rate, previousRate, isLoading } = useLatestBcvRate();

  if (isLoading || rate == null) return null;

  const delta = formatBcvDelta(rate, previousRate);

  return (
    <div
      className="hidden h-[30px] items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs text-[#c9d4de] sm:flex"
      title={t('shell.bcvHint')}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_0_3px_rgba(94,234,212,0.18)]" />
      <span className="text-muted-foreground">{t('shell.bcv')}</span>
      <b className="font-semibold tabular-nums text-foreground">{formatBcvRate(rate)}</b>
      {delta && (
        <span className="tabular-nums text-[11px] text-primary">{delta}</span>
      )}
    </div>
  );
}
