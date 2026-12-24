'use client';

import { MessageCircle, Plus } from 'lucide-react';
import { useI18n } from '@/i18n';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { TableActionTooltip } from '@/components/ui/table-action-tooltip';
import { formatMoney } from '@/features/dashboard/lib/format-money';
import { TableKeyboardRoot } from '@/components/ui/table-keyboard-root';
import type { FinanceKind, FinanceRow } from '../models/finance-row.model';
import {
  classifyRecord,
  formatShortDate,
  overdueDays,
  type AgingSummary,
  type TableFilter,
} from '../lib/aging';

function initials(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : '—';
}

interface FinancesTableProps {
  kind: FinanceKind;
  rows: FinanceRow[];
  summary: AgingSummary;
  tableFilter: TableFilter;
  today: Date;
  dateLocale: string;
  onFilter: (filter: TableFilter) => void;
  onPay: (row: FinanceRow) => void;
  onRemind: (row: FinanceRow) => void;
  onRemindOverdue: () => void;
}

export function FinancesTable({
  kind,
  rows,
  summary,
  tableFilter,
  today,
  dateLocale,
  onFilter,
  onPay,
  onRemind,
  onRemindOverdue,
}: FinancesTableProps) {
  const { t, tp } = useI18n();
  const ns = kind === 'receivable' ? 'accountsReceivable' : 'accountsPayable';

  return (
    <TableKeyboardRoot className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3.5 py-2.5">
        <h2 className="text-sm font-bold">
          {kind === 'receivable' ? t('accountsReceivable.title') : t('accountsPayable.title')}
        </h2>
        <FilterChip
          active={tableFilter === 'overdue'}
          tone="bad"
          onClick={() => onFilter('overdue')}
          label={tp('finances.filter.overdue', { count: String(summary.overdue.count) })}
        />
        <FilterChip
          active={tableFilter === 'dueSoon'}
          onClick={() => onFilter('dueSoon')}
          label={tp('finances.filter.dueSoon', { count: String(summary.dueSoon.count) })}
        />
        <FilterChip
          active={tableFilter === 'all'}
          onClick={() => onFilter('all')}
          label={tp('finances.filter.all', { count: String(summary.openCount) })}
        />
        <Button type="button" variant="outline" size="sm" className="ml-auto h-7 text-xs print:hidden" onClick={onRemindOverdue}>
          <MessageCircle className="h-3 w-3" />
          {t('finances.reminder.remindOverdue')}
        </Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState title={t(`${ns}.empty`)} description={t('finances.table.emptyHint')} />
      ) : (
        <>
        <p className="px-3.5 pt-2 text-xs text-muted-foreground md:hidden">{t('finances.table.scrollHint')}</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse">
            <thead>
              <tr className="bg-[#181d23]">
                <th className="px-2.5 py-2 text-left text-[10.5px] font-semibold uppercase tracking-[0.6px] text-[#7d8b99]">
                  {t(kind === 'receivable' ? 'accountsReceivable.field.customer' : 'accountsPayable.field.supplier')}
                </th>
                <th className="px-2.5 py-2 text-left text-[10.5px] font-semibold uppercase tracking-[0.6px] text-[#7d8b99]">
                  {t(kind === 'receivable' ? 'finances.field.invoice' : 'accountsPayable.field.purchaseOrder')}
                </th>
                <th className="px-2.5 py-2 text-left text-[10.5px] font-semibold uppercase tracking-[0.6px] text-[#7d8b99]">
                  {t(`${ns}.field.dueDate`)}
                </th>
                <th className="px-2.5 py-2 text-left text-[10.5px] font-semibold uppercase tracking-[0.6px] text-[#7d8b99]">
                  {t(`${ns}.field.status`)}
                </th>
                <th className="px-2.5 py-2 text-right text-[10.5px] font-semibold uppercase tracking-[0.6px] text-[#7d8b99]">
                  {t(`${ns}.field.balance`)}
                </th>
                <th className="sticky right-0 bg-[#181d23] px-2.5 py-2 text-right text-[10.5px] font-semibold uppercase tracking-[0.6px] text-[#7d8b99] print:hidden">
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const bucket = classifyRecord(row, today);
                const days = overdueDays(row.dueDate, today);
                return (
                  <tr key={row.id} className="border-b border-[#232b34] last:border-0">
                    <td className="h-[38px] px-2.5">
                      <div className="flex items-center gap-2">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-muted text-[11.5px] font-bold text-foreground/80">
                          {initials(row.partyName)}
                        </span>
                        <div>
                          <div className="text-[12.5px] font-semibold">{row.partyName}</div>
                          <div className="font-mono text-[11px] text-[#7d8b99]">{row.partyTaxId ?? '—'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-2.5 font-mono text-[11px] text-[#7d8b99]">{row.documentCode ?? '—'}</td>
                    <td className="px-2.5 text-[12.5px] tabular-nums text-foreground/70">
                      {formatShortDate(row.dueDate, dateLocale)}
                    </td>
                    <td className="px-2.5">
                      <StatusTag bucket={bucket} days={days} t={t} tp={tp} />
                    </td>
                    <td className="px-2.5 text-right text-[12.5px] font-semibold tabular-nums">{formatMoney(row.balance)}</td>
                    <td className="sticky right-0 bg-card px-2.5 text-right print:hidden">
                      <div className="inline-flex min-w-[168px] justify-end gap-1.5">
                        {row.balance > 0.01 && (
                          <button
                            type="button"
                            onClick={() => onPay(row)}
                            className="inline-flex h-[26px] items-center gap-1 rounded-[7px] border border-[#5eead4]/50 bg-[#5eead4]/8 px-2 text-[11.5px] font-semibold text-[#5eead4]"
                          >
                            <Plus className="h-3 w-3" />
                            {t(`${ns}.abonoTitle`)}
                          </button>
                        )}
                        <TableActionTooltip
                          label={
                            kind === 'receivable'
                              ? t('finances.reminder.whatsapp')
                              : t('finances.reminder.send')
                          }
                        >
                          <button
                            type="button"
                            aria-label={
                              kind === 'receivable'
                                ? t('finances.reminder.whatsapp')
                                : t('finances.reminder.send')
                            }
                            onClick={() => onRemind(row)}
                            disabled={
                              kind === 'receivable'
                                ? row.balance <= 0.01
                                : bucket !== 'overdue'
                            }
                            className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[7px] border border-border bg-card text-foreground/80 disabled:opacity-30"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </button>
                        </TableActionTooltip>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3.5 py-2 text-xs text-muted-foreground">
        <span>{tp('finances.table.showing', { shown: String(rows.length), total: String(summary.openCount) })}</span>
        <span className="tabular-nums">
          {t('finances.table.overdueBalance')} <b className="text-[#fca5a5]">{formatMoney(summary.overdue.total)}</b>
        </span>
      </div>
    </TableKeyboardRoot>
  );
}

function FilterChip({
  active,
  tone,
  label,
  onClick,
}: {
  active: boolean;
  tone?: 'bad';
  label: string;
  onClick: () => void;
}) {
  const activeClass =
    tone === 'bad' ? 'border-[#fca5a5]/50 bg-[#fca5a5]/10 text-[#fca5a5]' : 'border-border bg-muted text-foreground';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-[26px] items-center rounded-full border px-2.5 text-xs font-semibold ${
        active ? activeClass : 'border-border text-foreground/70'
      }`}
    >
      {label}
    </button>
  );
}

function StatusTag({
  bucket,
  days,
  t,
  tp,
}: {
  bucket: ReturnType<typeof classifyRecord>;
  days: number;
  t: (key: string) => string;
  tp: (key: string, params: Record<string, string>) => string;
}) {
  if (bucket === 'overdue') {
    return (
      <span className="inline-flex h-5 items-center rounded-full bg-[#fca5a5]/13 px-2 text-[11px] font-semibold text-[#fca5a5]">
        {tp('finances.status.overdueDays', { days: String(days) })}
      </span>
    );
  }
  if (bucket === 'dueSoon') {
    return (
      <span className="inline-flex h-5 items-center rounded-full bg-[#fcd34d]/12 px-2 text-[11px] font-semibold text-[#fcd34d]">
        {t('finances.status.dueSoon')}
      </span>
    );
  }
  return (
    <span className="inline-flex h-5 items-center rounded-full bg-[#5eead4]/12 px-2 text-[11px] font-semibold text-[#5eead4]">
      {t('finances.status.current')}
    </span>
  );
}
