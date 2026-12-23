'use client';

import { MessageCircle } from 'lucide-react';
import { useI18n } from '@/i18n';
import { formatMoney } from '@/features/dashboard/lib/format-money';
import { CashflowChart } from './cashflow-chart';
import type { CashflowMonth, OverdueSlice } from '../lib/aging';

interface CashflowAgingPanelsProps {
  cashflow: CashflowMonth[];
  breakdown: OverdueSlice[];
  overdueTotal: number;
  overdueCount: number;
  dateLocale: string;
  showCounterpart: boolean;
  onRemindOverdue: () => void;
}

export function CashflowAgingPanels({
  cashflow,
  breakdown,
  overdueTotal,
  overdueCount,
  dateLocale,
  showCounterpart,
  onRemindOverdue,
}: CashflowAgingPanelsProps) {
  const { t, tp } = useI18n();

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.7fr_1fr]">
      <div className="flex flex-col rounded-xl border border-border bg-card p-4">
        <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-heading text-sm font-bold">
              {t(showCounterpart ? 'finances.chart.title' : 'finances.chart.titleReceivable')}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t(showCounterpart ? 'finances.chart.subtitle' : 'finances.chart.subtitleReceivable')}
            </p>
          </div>
          <div className="flex gap-3 text-xs text-foreground/70">
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[#5eead4]" />
              {t('finances.chart.collected')}
            </span>
            {showCounterpart ? (
              <span className="inline-flex items-center gap-1.5">
                <i className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[#7dd3fc]" />
                {t('finances.chart.paid')}
              </span>
            ) : null}
          </div>
        </div>
        <CashflowChart
          months={cashflow}
          locale={dateLocale}
          emptyLabel={t('finances.chart.empty')}
          showPaid={showCounterpart}
        />
      </div>
      <div className="flex flex-col rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-sm font-bold">{t('finances.aging.title')}</h2>
          <span className="inline-flex h-5 items-center rounded-full bg-[#fca5a5]/13 px-2 text-[11px] font-semibold text-[#fca5a5] tabular-nums">
            {formatMoney(overdueTotal)}
          </span>
        </div>
        <div className="mt-3.5 flex flex-col gap-3">
          {breakdown.map((slice) => (
            <div key={slice.key}>
              <div className="mb-1 flex justify-between text-[12.5px]">
                <span>{t(`finances.aging.${slice.key}`)}</span>
                <b className="tabular-nums">
                  {formatMoney(slice.total)} · {slice.pct}%
                </b>
              </div>
              <div className="h-[7px] overflow-hidden rounded-full bg-muted">
                <i
                  className="block h-full rounded-full"
                  style={{
                    width: `${slice.pct}%`,
                    background: slice.key === 'd1to15' ? '#fcd34d' : slice.key === 'd16to30' ? '#fb923c' : '#fca5a5',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-auto flex items-center gap-2 rounded-[9px] border border-muted bg-background px-3 py-2 text-xs text-foreground/70">
          <MessageCircle className="h-3.5 w-3.5" />
          <span>
            <b className="text-foreground">
              {overdueCount === 1
                ? t('finances.reminder.readyOne')
                : tp('finances.reminder.ready', { count: String(overdueCount) })}
            </b>{' '}
            {t('finances.reminder.whatsapp')}
          </span>
          <button type="button" className="ml-auto font-semibold text-primary print:hidden" onClick={onRemindOverdue}>
            {t('finances.reminder.send')}
          </button>
        </div>
      </div>
    </div>
  );
}
