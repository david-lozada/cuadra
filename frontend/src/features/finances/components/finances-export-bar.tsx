'use client';

import Link from 'next/link';
import { BarChart3, Calendar, Download, FileText, Send } from 'lucide-react';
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
import { printPdf } from '../lib/export';
import { sileo } from 'sileo';
import type { FinanceKind } from '../models/finance-row.model';
import { useAuth } from '@/providers/auth-provider';
import { tenantNavigationConfig } from '@/config/navigation.config';
import { canAccessNavItem } from '@/lib/nav/visible-navigation';
import { parsePlanFeatures } from '@/lib/parse-features';

interface FinancesExportBarProps {
  kind: FinanceKind;
  rateBcvUsd: number | null;
  dateFrom: string;
  dateTo: string;
  statementMode: 'accounts' | 'party';
  onDateFrom: (value: string) => void;
  onDateTo: (value: string) => void;
  onStatementMode: (value: 'accounts' | 'party') => void;
  onExcel: () => void;
  onCsv: () => void;
  onWeekly: () => void;
}

export function FinancesExportBar({
  kind,
  rateBcvUsd,
  dateFrom,
  dateTo,
  statementMode,
  onDateFrom,
  onDateTo,
  onStatementMode,
  onExcel,
  onCsv,
  onWeekly,
}: FinancesExportBarProps) {
  const { t, tp } = useI18n();
  const { effectiveRoleSlug, systemRoleSlug, currentOrg } = useAuth();
  const payablesNavItem = tenantNavigationConfig.find((item) => item.key === 'accountsPayable');
  const canSeePayables = Boolean(
    payablesNavItem &&
      canAccessNavItem(payablesNavItem, {
        effectiveRoleSlug,
        systemRoleSlug,
        userFeatures: parsePlanFeatures(currentOrg?.plan?.features),
        shell: 'tenant',
        planName: currentOrg?.plan?.name,
      }),
  );

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between print:hidden">
        <p className="text-[12.5px] text-muted-foreground">
          {rateBcvUsd
            ? tp('finances.subtitleWithRate', {
                rate: rateBcvUsd.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
              })
            : t('finances.subtitle')}
        </p>
        <div className="flex gap-1 rounded-[9px] border border-border bg-card p-[3px]">
          <Link
            href="/accounts-receivable"
            className={`rounded-[7px] px-3 py-1.5 text-[12.5px] ${
              kind === 'receivable' ? 'bg-muted font-semibold text-foreground' : 'font-medium text-muted-foreground'
            }`}
          >
            {t('accountsReceivable.title')}
          </Link>
          {canSeePayables ? (
            <Link
              href="/accounts-payable"
              className={`rounded-[7px] px-3 py-1.5 text-[12.5px] ${
                kind === 'payable' ? 'bg-muted font-semibold text-foreground' : 'font-medium text-muted-foreground'
              }`}
            >
              {t('accountsPayable.title')}
            </Link>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 print:hidden">
        <span className="flex items-center gap-1.5 text-[12.5px] font-semibold">
          <BarChart3 className="h-4 w-4" />
          {t('finances.reports')}
        </span>
        <div className="flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
          <Input
            type="date"
            aria-label={t('finances.export.dateFrom')}
            value={dateFrom}
            onChange={(e) => onDateFrom(e.target.value)}
            className="h-7 w-[132px] text-xs"
          />
          <span className="text-xs text-muted-foreground">–</span>
          <Input
            type="date"
            aria-label={t('finances.export.dateTo')}
            value={dateTo}
            onChange={(e) => onDateTo(e.target.value)}
            className="h-7 w-[132px] text-xs"
          />
        </div>
        <Select value={statementMode} onValueChange={(v) => onStatementMode(v as 'accounts' | 'party')}>
          <SelectTrigger className="h-7 w-[220px] text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="accounts">{t('finances.statement.accounts')}</SelectItem>
            <SelectItem value="party">
              {kind === 'receivable' ? t('finances.statement.byCustomer') : t('finances.statement.bySupplier')}
            </SelectItem>
          </SelectContent>
        </Select>
        <span className="ml-1 text-xs text-muted-foreground">{t('finances.export.label')}</span>
        <div className="flex overflow-hidden rounded-lg border border-border">
          <button type="button" onClick={() => { sileo.success({ description: t('finances.export.pdfHint') }); printPdf(); }} className="flex items-center gap-1 border-r border-border px-2.5 py-1 text-xs font-semibold text-foreground/80 hover:bg-muted">
            <FileText className="h-3 w-3" />
            PDF
          </button>
          <button type="button" onClick={onExcel} className="flex items-center gap-1 border-r border-border px-2.5 py-1 text-xs font-semibold text-foreground/80 hover:bg-muted">
            <FileText className="h-3 w-3" />
            Excel
          </button>
          <button type="button" onClick={onCsv} className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-foreground/80 hover:bg-muted">
            <FileText className="h-3 w-3" />
            CSV
          </button>
        </div>
        <Button type="button" variant="outline" size="sm" className="ml-auto h-7 text-xs" onClick={onWeekly}>
          <Send className="h-3 w-3" />
          {t('finances.weekly.send')}
        </Button>
        <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={onCsv}>
          <Download className="h-3 w-3" />
          {t('finances.export.download')}
        </Button>
      </div>
    </>
  );
}
