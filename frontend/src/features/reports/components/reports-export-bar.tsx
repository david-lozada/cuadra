'use client';

import { useMemo, useState } from 'react';
import { BarChart3, Download, FileText } from 'lucide-react';
import { sileo } from 'sileo';
import { useI18n } from '@/i18n';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useFinancesData } from '@/features/finances/hooks/use-finances-data';
import { classifyRecord, inIssueRange } from '@/features/finances/lib/aging';
import { downloadCsv, downloadExcel, printPdf, type ExportColumn, type ExportRow } from '@/features/finances/lib/export';

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function firstOfMonthIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

export function ReportsExportBar() {
  const { t } = useI18n();
  const data = useFinancesData('receivable');
  const [kind, setKind] = useState<'receivable' | 'payable'>('receivable');
  const [dateFrom, setDateFrom] = useState(firstOfMonthIso);
  const [dateTo, setDateTo] = useState(todayIso);
  const today = useMemo(() => new Date(), []);

  const openRows = (kind === 'receivable' ? data.receivables : data.payables).filter(
    (row) => row.balance > 0.01 && row.status === 0,
  );
  const rows = openRows.filter((row) => inIssueRange(row, dateFrom, dateTo) || classifyRecord(row, today) === 'overdue');

  const columns: ExportColumn[] = [
    { key: 'party', label: t(kind === 'receivable' ? 'accountsReceivable.field.customer' : 'accountsPayable.field.supplier') },
    { key: 'document', label: t(kind === 'receivable' ? 'accountsReceivable.field.sale' : 'accountsPayable.field.purchaseOrder') },
    { key: 'dueDate', label: t('accountsReceivable.field.dueDate') },
    { key: 'status', label: t('accountsReceivable.field.status') },
    { key: 'balance', label: t('accountsReceivable.field.balance') },
  ];

  const exportRows = (): ExportRow[] =>
    rows.map((row) => ({
      party: row.partyName,
      document: row.documentCode ?? '',
      dueDate: row.dueDate ? row.dueDate.substring(0, 10) : '',
      status: classifyRecord(row, today) === 'overdue' ? t('finances.status.overdue') : t('finances.status.current'),
      balance: Number(row.balance.toFixed(2)),
    }));

  const stamp = todayIso();
  const fileBase = kind === 'receivable' ? `reporte-cxc-${stamp}` : `reporte-cxp-${stamp}`;

  const guard = (run: () => void) => {
    if (exportRows().length === 0) {
      sileo.error({ description: t('finances.export.empty') });
      return;
    }
    run();
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 print:hidden">
      <span className="flex items-center gap-1.5 text-[12.5px] font-semibold">
        <BarChart3 className="h-4 w-4" />
        {t('finances.reports')}
      </span>
      <Select value={kind} onValueChange={(v) => setKind(v as 'receivable' | 'payable')}>
        <SelectTrigger className="h-7 w-[200px] text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="receivable">{t('accountsReceivable.title')}</SelectItem>
          <SelectItem value="payable">{t('accountsPayable.title')}</SelectItem>
        </SelectContent>
      </Select>
      <Input
        type="date"
        aria-label={t('finances.export.dateFrom')}
        value={dateFrom}
        onChange={(e) => setDateFrom(e.target.value)}
        className="h-7 w-[132px] text-xs"
      />
      <span className="text-xs text-muted-foreground">–</span>
      <Input
        type="date"
        aria-label={t('finances.export.dateTo')}
        value={dateTo}
        onChange={(e) => setDateTo(e.target.value)}
        className="h-7 w-[132px] text-xs"
      />
      <span className="text-xs text-muted-foreground">{t('finances.export.label')}</span>
      <div className="flex overflow-hidden rounded-lg border border-border">
        <button type="button" onClick={() => { sileo.success({ description: t('finances.export.pdfHint') }); printPdf(); }} className="flex items-center gap-1 border-r border-border px-2.5 py-1 text-xs font-semibold hover:bg-muted">
          <FileText className="h-3 w-3" />
          PDF
        </button>
        <button
          type="button"
          onClick={() => guard(() => { downloadExcel(columns, exportRows(), `${fileBase}.xls`, kind === 'receivable' ? 'CxC' : 'CxP'); sileo.success({ description: t('finances.export.excelDone') }); })}
          className="flex items-center gap-1 border-r border-border px-2.5 py-1 text-xs font-semibold hover:bg-muted"
        >
          <FileText className="h-3 w-3" />
          Excel
        </button>
        <button
          type="button"
          onClick={() => guard(() => { downloadCsv(columns, exportRows(), `${fileBase}.csv`); sileo.success({ description: t('finances.export.csvDone') }); })}
          className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold hover:bg-muted"
        >
          <FileText className="h-3 w-3" />
          CSV
        </button>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="ml-auto h-7 text-xs"
        onClick={() => guard(() => { downloadCsv(columns, exportRows(), `${fileBase}.csv`); sileo.success({ description: t('finances.export.csvDone') }); })}
      >
        <Download className="h-3 w-3" />
        {t('finances.export.download')}
      </Button>
    </div>
  );
}
