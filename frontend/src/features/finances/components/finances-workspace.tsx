'use client';

import { useMemo, useState } from 'react';
import { sileo } from 'sileo';
import { useI18n } from '@/i18n';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMoney } from '@/features/dashboard/lib/format-money';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { useFinancesData } from '../hooks/use-finances-data';
import { AgingStrip } from './aging-strip';
import { CashflowAgingPanels } from './cashflow-aging-panels';
import { FinancesExportBar } from './finances-export-bar';
import { FinancesTable } from './finances-table';
import { PaymentDialog } from './payment-dialog';
import type { FinanceKind, FinanceRow } from '../models/finance-row.model';
import {
  classifyRecord,
  formatShortDate,
  matchesTableFilter,
  monthlyCashflow,
  overdueBreakdown,
  overdueDays,
  sortByUrgency,
  summarizeAging,
  type TableFilter,
} from '../lib/aging';
import { downloadCsv, downloadExcel, type ExportColumn, type ExportRow } from '../lib/export';
import { copyText, whatsappUrl } from '../lib/reminder';

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function firstOfMonthIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

interface PaymentState {
  open: boolean;
  selected: FinanceRow | null;
  amount: string;
  note: string;
  error: string;
}

const CLOSED_PAYMENT: PaymentState = {
  open: false,
  selected: null,
  amount: '',
  note: '',
  error: '',
};

interface FinancesWorkspaceProps {
  kind: FinanceKind;
}

export function FinancesWorkspace({ kind }: FinancesWorkspaceProps) {
  const { t, tp, locale } = useI18n();
  const dateLocale = locale === 'en' ? 'en-US' : 'es-VE';
  const today = useMemo(() => new Date(), []);
  const data = useFinancesData(kind);
  const ns = kind === 'receivable' ? 'accountsReceivable' : 'accountsPayable';

  const [dateFrom, setDateFrom] = useState(firstOfMonthIso);
  const [dateTo, setDateTo] = useState(todayIso);
  const [statementMode, setStatementMode] = useState<'accounts' | 'party'>('accounts');
  const [tableFilter, setTableFilter] = useState<TableFilter>('overdue');
  const [payment, setPayment] = useState<PaymentState>(CLOSED_PAYMENT);

  const summary = useMemo(
    () => summarizeAging(data.rows, today, (row) => row.partyId),
    [data.rows, today],
  );
  const breakdown = useMemo(() => overdueBreakdown(data.rows, today), [data.rows, today]);
  const cashflow = useMemo(
    () =>
      monthlyCashflow(
        data.showCounterpart || kind === 'receivable' ? data.receivables : [],
        data.showCounterpart || kind === 'payable' ? data.payables : [],
        today,
      ),
    [data.receivables, data.payables, data.showCounterpart, kind, today],
  );
  const tableRows = useMemo(
    () => sortByUrgency(data.rows.filter((row) => matchesTableFilter(row, tableFilter, today)), today),
    [data.rows, tableFilter, today],
  );
  const overdueRows = useMemo(
    () => sortByUrgency(data.rows.filter((row) => classifyRecord(row, today) === 'overdue'), today),
    [data.rows, today],
  );

  const reminderText = (row: FinanceRow) =>
    tp('finances.reminder.message', {
      name: row.partyName,
      code: row.documentCode ?? '—',
      balance: formatMoney(row.balance),
      due: formatShortDate(row.dueDate, dateLocale),
      days: String(overdueDays(row.dueDate, today)),
    });

  const sendReminder = async (row: FinanceRow) => {
    const message = reminderText(row);
    try {
      await copyText(message);
      window.open(whatsappUrl(row.partyPhone, message), '_blank', 'noopener,noreferrer');
      sileo.success({ description: t('finances.reminder.copied') });
    } catch {
      sileo.error({ description: t('finances.reminder.error') });
    }
  };

  const remindOverdue = async () => {
    if (overdueRows.length === 0) {
      sileo.error({ description: t('finances.reminder.none') });
      return;
    }
    const message = overdueRows.map(reminderText).join('\n\n');
    try {
      await copyText(message);
      sileo.success({ description: t('finances.reminder.copiedManyHint') });
    } catch {
      sileo.error({ description: t('finances.reminder.error') });
    }
  };

  const exportColumns: ExportColumn[] = [
    { key: 'party', label: t(kind === 'receivable' ? 'accountsReceivable.field.customer' : 'accountsPayable.field.supplier') },
    { key: 'taxId', label: t('finances.field.taxId') },
    { key: 'document', label: t(kind === 'receivable' ? 'accountsReceivable.field.sale' : 'accountsPayable.field.purchaseOrder') },
    { key: 'dueDate', label: t(`${ns}.field.dueDate`) },
    { key: 'status', label: t(`${ns}.field.status`) },
    { key: 'balance', label: t(`${ns}.field.balance`) },
  ];

  const exportRows = (): ExportRow[] => {
    const rowsForExport = tableFilter === 'all'
      ? data.rows.filter((row) => row.balance > 0.01 && row.status === 0)
      : tableRows;
    if (statementMode === 'party') {
      const grouped = new Map<string, { party: string; taxId: string; balance: number; count: number }>();
      for (const row of rowsForExport) {
        const key = row.partyId ?? row.partyName;
        const current = grouped.get(key) ?? { party: row.partyName, taxId: row.partyTaxId ?? '', balance: 0, count: 0 };
        current.balance += row.balance;
        current.count += 1;
        grouped.set(key, current);
      }
      return [...grouped.values()].map((row) => ({
        party: row.party,
        taxId: row.taxId,
        document: String(row.count),
        dueDate: '',
        status: t('finances.statement.party'),
        balance: Number(row.balance.toFixed(2)),
      }));
    }
    return rowsForExport.map((row) => ({
      party: row.partyName,
      taxId: row.partyTaxId ?? '',
      document: row.documentCode ?? '',
      dueDate: row.dueDate ? row.dueDate.substring(0, 10) : '',
      status:
        classifyRecord(row, today) === 'overdue'
          ? t('finances.status.overdue')
          : classifyRecord(row, today) === 'dueSoon'
            ? t('finances.status.dueSoon')
            : t('finances.status.current'),
      balance: Number(row.balance.toFixed(2)),
    }));
  };

  const fileBase = `${kind === 'receivable' ? 'cxc' : 'cxp'}-${todayIso()}`;

  const handleCsv = () => {
    const rows = exportRows();
    if (rows.length === 0) {
      sileo.error({ description: t('finances.export.empty') });
      return;
    }
    downloadCsv(exportColumns, rows, `${fileBase}.csv`);
    sileo.success({ description: t('finances.export.csvDone') });
  };

  const handleExcel = () => {
    const rows = exportRows();
    if (rows.length === 0) {
      sileo.error({ description: t('finances.export.empty') });
      return;
    }
    downloadExcel(exportColumns, rows, `${fileBase}.xls`, kind === 'receivable' ? 'CxC' : 'CxP');
    sileo.success({ description: t('finances.export.excelDone') });
  };

  const sendWeekly = async () => {
    const text = tp('finances.weekly.summary', {
      overdue: formatMoney(summary.overdue.total),
      dueSoon: formatMoney(summary.dueSoon.total),
      current: formatMoney(summary.current.total),
      total: formatMoney(summary.openTotal),
    });
    try {
      await copyText(text);
      sileo.success({ description: t('finances.weekly.copied') });
    } catch {
      sileo.error({ description: t('finances.reminder.error') });
    }
  };

  const handlePayment = () => {
    if (!payment.selected) return;
    const parsed = Number(payment.amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setPayment((prev) => ({ ...prev, error: t(`${ns}.error.invalidAmount`) }));
      return;
    }
    if (parsed > payment.selected.balance + 0.01) {
      setPayment((prev) => ({ ...prev, error: t(`${ns}.error.exceedsBalance`) }));
      return;
    }
    data.registerPayment.mutate(
      { id: payment.selected.id, data: { amount: parsed, note: payment.note || undefined } },
      {
        onSuccess: () => {
          setPayment(CLOSED_PAYMENT);
          sileo.success({ description: t(`${ns}.paymentRegistered`) });
        },
        onError: (err) => {
          setPayment((prev) => ({ ...prev, error: userFacingApiError(err, t(`${ns}.error.payment`)) }));
        },
      },
    );
  };

  if (data.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-12 w-full" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (data.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{t(`${ns}.error.load`)}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="finances-workspace space-y-3 print:space-y-4">
      <FinancesExportBar
        kind={kind}
        rateBcvUsd={data.rateBcvUsd}
        dateFrom={dateFrom}
        dateTo={dateTo}
        statementMode={statementMode}
        onDateFrom={setDateFrom}
        onDateTo={setDateTo}
        onStatementMode={setStatementMode}
        onExcel={handleExcel}
        onCsv={handleCsv}
        onWeekly={() => void sendWeekly()}
      />
      <AgingStrip
        kind={kind}
        summary={summary}
        counterpartTotal={data.counterpartTotal}
        showCounterpart={data.showCounterpart}
        rateBcvUsd={data.rateBcvUsd}
        dateLocale={dateLocale}
      />
      <CashflowAgingPanels
        cashflow={cashflow}
        breakdown={breakdown}
        overdueTotal={summary.overdue.total}
        overdueCount={overdueRows.length}
        dateLocale={dateLocale}
        showCounterpart={data.showCounterpart}
        onRemindOverdue={() => void remindOverdue()}
      />
      <FinancesTable
        kind={kind}
        rows={tableRows}
        summary={summary}
        tableFilter={tableFilter}
        today={today}
        dateLocale={dateLocale}
        onFilter={setTableFilter}
        onPay={(row) =>
          setPayment({
            open: true,
            selected: row,
            amount: row.balance > 0 ? String(row.balance) : '',
            note: '',
            error: '',
          })
        }
        onRemind={(row) => void sendReminder(row)}
        onRemindOverdue={() => void remindOverdue()}
      />
      <PaymentDialog
        open={payment.open}
        title={t(`${ns}.abonoTitle`)}
        partyName={payment.selected?.partyName ?? ''}
        balance={payment.selected?.balance ?? 0}
        amount={payment.amount}
        note={payment.note}
        error={payment.error}
        pending={data.registerPayment.isPending}
        confirmLabel={t(`${ns}.abono`)}
        amountLabel={t(`${ns}.field.abonoAmount`)}
        noteLabel={t(`${ns}.field.note`)}
        notePlaceholder={t(`${ns}.notePlaceholder`)}
        amountId={kind === 'receivable' ? 'ar-abono-amount' : 'ap-abono-amount'}
        noteId={kind === 'receivable' ? 'ar-abono-note' : 'ap-abono-note'}
        showCollectionAccounts={kind === 'receivable'}
        onOpenChange={(open) => setPayment((prev) => ({ ...prev, open }))}
        onAmountChange={(amount) => setPayment((prev) => ({ ...prev, amount }))}
        onNoteChange={(note) => setPayment((prev) => ({ ...prev, note }))}
        onConfirm={handlePayment}
      />
    </div>
  );
}
