'use client';

import { useI18n } from '@/i18n';
import { formatMoney } from '@/features/dashboard/lib/format-money';
import type { AgingSummary } from '../lib/aging';
import { formatShortDate, toUsd } from '../lib/aging';
import type { FinanceKind } from '../models/finance-row.model';

function usdLabel(amount: number, rate: number | null): string | null {
  const usd = toUsd(amount, rate);
  if (usd === null) return null;
  return `$ ${usd.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface AgingStripProps {
  kind: FinanceKind;
  summary: AgingSummary;
  counterpartTotal: number;
  showCounterpart: boolean;
  rateBcvUsd: number | null;
  dateLocale: string;
}

export function AgingStrip({
  kind,
  summary,
  counterpartTotal,
  showCounterpart,
  rateBcvUsd,
  dateLocale,
}: AgingStripProps) {
  const { t, tp } = useI18n();
  const overduePct = summary.openTotal > 0 ? (summary.overdue.total / summary.openTotal) * 100 : 0;
  const dueSoonPct = summary.openTotal > 0 ? (summary.dueSoon.total / summary.openTotal) * 100 : 0;
  const currentPct = summary.openTotal > 0 ? (summary.current.total / summary.openTotal) * 100 : 0;
  const counterpartLabel =
    kind === 'receivable'
      ? tp('finances.total.openPayable', { amount: formatMoney(counterpartTotal) })
      : tp('finances.total.openReceivable', { amount: formatMoney(counterpartTotal) });

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1.25fr]">
      <BucketCard
        tone="bad"
        label={t('finances.bucket.overdue')}
        tag={
          summary.overdue.partyCount === 1
            ? t(kind === 'receivable' ? 'finances.bucket.customerOne' : 'finances.bucket.supplierOne')
            : tp(kind === 'receivable' ? 'finances.bucket.customers' : 'finances.bucket.suppliers', {
                count: String(summary.overdue.partyCount),
              })
        }
        value={formatMoney(summary.overdue.total)}
        hint={tp('finances.bucket.avgOverdue', { days: String(summary.overdue.avgOverdueDays) })}
        usd={usdLabel(summary.overdue.total, rateBcvUsd)}
      />
      <BucketCard
        tone="warn"
        label={t('finances.bucket.dueSoon')}
        tag={
          summary.dueSoon.count === 1
            ? t('finances.bucket.accountOne')
            : tp('finances.bucket.accounts', { count: String(summary.dueSoon.count) })
        }
        value={formatMoney(summary.dueSoon.total)}
        hint={
          summary.dueSoon.nextDueDate
            ? tp('finances.bucket.nextDue', { date: formatShortDate(summary.dueSoon.nextDueDate, dateLocale) })
            : t('finances.bucket.noUpcoming')
        }
        usd={usdLabel(summary.dueSoon.total, rateBcvUsd)}
      />
      <BucketCard
        tone="ok"
        label={t('finances.bucket.current')}
        tag={
          summary.current.count === 1
            ? t('finances.bucket.accountOne')
            : tp('finances.bucket.accounts', { count: String(summary.current.count) })
        }
        value={formatMoney(summary.current.total)}
        hint={t('finances.bucket.noRisk')}
        usd={usdLabel(summary.current.total, rateBcvUsd)}
      />
      <div className="relative overflow-hidden rounded-xl border border-border bg-[linear-gradient(135deg,#1c2229,#1a2429)] p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.6px] text-muted-foreground">
            {kind === 'receivable' ? t('finances.total.receivable') : t('finances.total.payable')}
          </span>
          {showCounterpart ? (
            <span className="inline-flex h-5 items-center rounded-full bg-[#7dd3fc]/12 px-2 text-[11px] font-semibold text-[#7dd3fc]">
              {counterpartLabel}
            </span>
          ) : null}
        </div>
        <p className="mt-1.5 font-heading text-2xl font-bold tracking-tight tabular-nums">
          {formatMoney(summary.openTotal)}
        </p>
        <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-muted">
          <i className="block h-full bg-[#fca5a5]" style={{ width: `${overduePct}%` }} />
          <i className="block h-full bg-[#fcd34d]" style={{ width: `${dueSoonPct}%` }} />
          <i className="block h-full bg-[#5eead4]" style={{ width: `${currentPct}%` }} />
        </div>
      </div>
    </div>
  );
}

function BucketCard({
  tone,
  label,
  tag,
  value,
  hint,
  usd,
}: {
  tone: 'bad' | 'warn' | 'ok';
  label: string;
  tag: string;
  value: string;
  hint: string;
  usd: string | null;
}) {
  const accent = tone === 'bad' ? '#fca5a5' : tone === 'warn' ? '#fcd34d' : '#5eead4';
  const tagClass =
    tone === 'bad'
      ? 'bg-[#fca5a5]/13 text-[#fca5a5]'
      : tone === 'warn'
        ? 'bg-[#fcd34d]/12 text-[#fcd34d]'
        : 'bg-[#5eead4]/12 text-[#5eead4]';
  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-card p-4">
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: accent }} />
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.6px] text-muted-foreground">{label}</span>
        <span className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold ${tagClass}`}>{tag}</span>
      </div>
      <p
        className="mt-1.5 font-heading text-2xl font-bold tracking-tight tabular-nums"
        style={{ color: tone === 'ok' ? undefined : accent }}
      >
        {value}
      </p>
      <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
        <span>{hint}</span>
        {usd && <span className="tabular-nums">{usd}</span>}
      </div>
    </div>
  );
}
