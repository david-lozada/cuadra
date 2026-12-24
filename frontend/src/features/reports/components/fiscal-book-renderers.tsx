'use client';

import type { ReactNode } from 'react';
import { useI18n } from '@/i18n';
import { formatReportDate } from '../lib/format-report-date';
import { sumField } from '../lib/fiscal-books';
import { ReportEmptyState } from './report-empty-state';

function formatBs(amount: number): string {
  return `Bs. ${amount.toLocaleString('es-VE', { minimumFractionDigits: 2 })}`;
}

function formatUsd(amount: number): string {
  return `$ ${amount.toLocaleString('es-VE', { minimumFractionDigits: 2 })}`;
}

function paymentMethodLabel(method: string, t: (key: string) => string): string {
  switch (method) {
    case 'cash':
      return t('reports.paymentMethods.cash');
    case 'pago_movil':
      return t('reports.paymentMethods.pago_movil');
    case 'transfer':
      return t('reports.paymentMethods.transfer');
    case 'card':
      return t('reports.paymentMethods.card');
    case 'mixed':
      return t('reports.paymentMethods.mixed');
    case 'credit':
      return t('reports.paymentMethods.credit');
    case 'cashea':
      return t('reports.paymentMethods.cashea');
    default:
      return method || '—';
  }
}

function KpiGrid({ cards }: { cards: { label: string; value: string }[] }) {
  return (
    <div className="kpi-grid grid gap-3 sm:gap-4 grid-cols-2 md:grid-cols-3 print:grid-cols-3">
      {cards.map((card) => (
        <div
          key={card.label}
          className="kpi-card rounded-lg border bg-card p-3 sm:p-4 print:border-gray-300 print:shadow-none"
        >
          <p className="kpi-label text-xs text-muted-foreground mb-1 print:text-gray-500">{card.label}</p>
          <p className="kpi-value text-base sm:text-lg font-bold break-words tabular-nums text-primary print:text-black">
            {card.value}
          </p>
        </div>
      ))}
    </div>
  );
}

function bookRowKey(row: Record<string, unknown>): string {
  return [
    row.document_number,
    row.invoice_number,
    row.payment_method_label,
    row.date,
    row.customer_rif,
    row.supplier_rif,
    row.currency,
    row.total_bs,
    row.amount_bs,
    row.igtf_usd,
  ]
    .map((value) => (value == null ? '' : String(value)))
    .join('|');
}

function BookTable({
  rows,
  columns,
  totals,
}: {
  rows: Record<string, unknown>[];
  columns: { key: string; label: string; align?: 'left' | 'right'; format?: (v: unknown, row: Record<string, unknown>) => ReactNode }[];
  totals?: Record<string, ReactNode>;
}) {
  if (rows.length === 0) return <ReportEmptyState />;

  return (
    <div className="report-table-wrapper overflow-x-auto rounded-lg border print:border-gray-300">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-muted/50 print:bg-gray-100">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`py-3 px-3 font-semibold text-muted-foreground border-b print:text-black print:border-gray-300 ${col.align === 'right' ? 'text-right' : 'text-left'}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={bookRowKey(row)}
              className={`border-b border-border/30 print:border-gray-200 ${index % 2 === 0 ? 'bg-muted/20 print:bg-gray-50' : ''}`}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`py-2 px-3 ${col.align === 'right' ? 'text-right tabular-nums' : ''}`}
                >
                  {col.format ? col.format(row[col.key], row) : String(row[col.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
          {totals ? (
            <tr className="border-t-2 border-border font-semibold print:border-black">
              {columns.map((col, index) => (
                <td
                  key={col.key}
                  className={`py-2 px-3 ${col.align === 'right' ? 'text-right tabular-nums' : ''}`}
                >
                  {totals[col.key] ?? (index === 0 ? '' : '')}
                </td>
              ))}
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

export function FiscalSalesBookRenderer({ results }: { results: Record<string, unknown> }) {
  const { t } = useI18n();
  const rows = (results.rows as Record<string, unknown>[]) || [];
  if (rows.length === 0) return <ReportEmptyState />;

  return (
    <>
      <KpiGrid
        cards={[
          { label: t('reports.fields.totalSales'), value: formatBs(sumField(rows, 'total_bs')) },
          { label: t('reports.fields.exemptBs'), value: formatBs(sumField(rows, 'exempt_bs')) },
          { label: t('reports.fields.taxableBase'), value: formatBs(sumField(rows, 'taxable_base_bs')) },
          { label: t('reports.fields.ivaDebit'), value: formatBs(sumField(rows, 'iva_bs')) },
          { label: t('reports.fields.ivaWithheld'), value: formatBs(sumField(rows, 'iva_withheld_bs')) },
          { label: t('reports.fields.igtfBs'), value: formatBs(sumField(rows, 'igtf_bs')) },
        ]}
      />
      <BookTable
        rows={rows}
        totals={{
          date: t('reports.fields.totals'),
          total_bs: formatBs(sumField(rows, 'total_bs')),
          total_usd: formatUsd(sumField(rows, 'total_usd')),
          exempt_bs: formatBs(sumField(rows, 'exempt_bs')),
          taxable_base_bs: formatBs(sumField(rows, 'taxable_base_bs')),
          iva_bs: formatBs(sumField(rows, 'iva_bs')),
          iva_withheld_bs: formatBs(sumField(rows, 'iva_withheld_bs')),
          igtf_bs: formatBs(sumField(rows, 'igtf_bs')),
          igtf_usd: formatUsd(sumField(rows, 'igtf_usd')),
        }}
        columns={[
          { key: 'date', label: t('reports.fields.date'), format: (v) => formatReportDate(v) },
          { key: 'document_number', label: t('reports.fields.documentNumber') },
          { key: 'control_number', label: t('reports.fields.invoiceControlNumber') },
          { key: 'customer_rif', label: t('reports.fields.rif') },
          { key: 'customer_name', label: t('reports.fields.customer') },
          { key: 'transaction_type', label: t('reports.fields.transactionType') },
          { key: 'total_bs', label: t('reports.fields.totalBs'), align: 'right', format: (v) => formatBs(Number(v) || 0) },
          { key: 'total_usd', label: t('reports.fields.totalUsd'), align: 'right', format: (v) => formatUsd(Number(v) || 0) },
          { key: 'exempt_bs', label: t('reports.fields.exemptBs'), align: 'right', format: (v) => formatBs(Number(v) || 0) },
          { key: 'taxable_base_bs', label: t('reports.fields.taxableBase'), align: 'right', format: (v) => formatBs(Number(v) || 0) },
          { key: 'iva_rate', label: t('reports.fields.taxRate'), align: 'right', format: (v) => `${Number(v) || 0}%` },
          { key: 'iva_bs', label: t('reports.fields.ivaDebit'), align: 'right', format: (v) => formatBs(Number(v) || 0) },
          { key: 'iva_withheld_bs', label: t('reports.fields.ivaWithheld'), align: 'right', format: (v) => formatBs(Number(v) || 0) },
          { key: 'igtf_base_usd', label: t('reports.fields.igtfBaseUsd'), align: 'right', format: (v) => formatUsd(Number(v) || 0) },
          { key: 'igtf_usd', label: t('reports.fields.igtfUsd'), align: 'right', format: (v) => formatUsd(Number(v) || 0) },
        ]}
      />
    </>
  );
}

export function FiscalPurchasesBookRenderer({ results }: { results: Record<string, unknown> }) {
  const { t } = useI18n();
  const rows = (results.rows as Record<string, unknown>[]) || [];
  if (rows.length === 0) return <ReportEmptyState />;

  return (
    <>
      <KpiGrid
        cards={[
          { label: t('reports.fields.totalPurchases'), value: formatBs(sumField(rows, 'total_bs')) },
          { label: t('reports.fields.taxableBase'), value: formatBs(sumField(rows, 'taxable_base_bs')) },
          { label: t('reports.fields.ivaCredit'), value: formatBs(sumField(rows, 'iva_credit_bs')) },
          { label: t('reports.fields.ivaWithheld'), value: formatBs(sumField(rows, 'iva_withheld_bs')) },
        ]}
      />
      <BookTable
        rows={rows}
        totals={{
          date: t('reports.fields.totals'),
          total_bs: formatBs(sumField(rows, 'total_bs')),
          total_usd: formatUsd(sumField(rows, 'total_usd')),
          exempt_bs: formatBs(sumField(rows, 'exempt_bs')),
          taxable_base_bs: formatBs(sumField(rows, 'taxable_base_bs')),
          iva_credit_bs: formatBs(sumField(rows, 'iva_credit_bs')),
          iva_withheld_bs: formatBs(sumField(rows, 'iva_withheld_bs')),
        }}
        columns={[
          { key: 'date', label: t('reports.fields.date'), format: (v) => formatReportDate(v) },
          { key: 'invoice_number', label: t('reports.fields.invoiceNumber') },
          { key: 'control_number', label: t('reports.fields.invoiceControlNumber') },
          { key: 'supplier_rif', label: t('reports.fields.rif') },
          { key: 'supplier_name', label: t('reports.fields.supplier') },
          { key: 'total_bs', label: t('reports.fields.totalBs'), align: 'right', format: (v) => formatBs(Number(v) || 0) },
          { key: 'total_usd', label: t('reports.fields.totalUsd'), align: 'right', format: (v) => formatUsd(Number(v) || 0) },
          { key: 'exempt_bs', label: t('reports.fields.exemptPurchases'), align: 'right', format: (v) => formatBs(Number(v) || 0) },
          { key: 'taxable_base_bs', label: t('reports.fields.taxableBase'), align: 'right', format: (v) => formatBs(Number(v) || 0) },
          { key: 'iva_rate', label: t('reports.fields.taxRate'), align: 'right', format: (v) => `${Number(v) || 0}%` },
          { key: 'iva_credit_bs', label: t('reports.fields.ivaCredit'), align: 'right', format: (v) => formatBs(Number(v) || 0) },
          { key: 'iva_withheld_bs', label: t('reports.fields.ivaWithheld'), align: 'right', format: (v) => formatBs(Number(v) || 0) },
        ]}
      />
    </>
  );
}

export function FiscalIgtfSummaryRenderer({ results }: { results: Record<string, unknown> }) {
  const { t } = useI18n();
  const rows = (results.rows as Record<string, unknown>[]) || [];
  if (rows.length === 0) return <ReportEmptyState />;

  const foreignRows = rows.filter((row) => row.foreign_currency === true || row.currency === 'USD');
  const vesRows = rows.filter((row) => !(row.foreign_currency === true || row.currency === 'USD'));
  const byMethod = new Map<string, { method: string; count: number; usd: number; bs: number; igtfUsd: number; igtfBs: number }>();
  for (const row of rows) {
    const method = String(row.payment_method_label || row.payment_method || '');
    const current = byMethod.get(method) ?? { method, count: 0, usd: 0, bs: 0, igtfUsd: 0, igtfBs: 0 };
    current.count += 1;
    current.usd += Number(row.amount_usd) || 0;
    current.bs += Number(row.amount_bs) || 0;
    current.igtfUsd += Number(row.igtf_usd) || 0;
    current.igtfBs += Number(row.igtf_bs) || 0;
    byMethod.set(method, current);
  }

  return (
    <>
      <KpiGrid
        cards={[
          { label: t('reports.fields.igtfBaseUsd'), value: formatUsd(sumField(foreignRows, 'igtf_base_usd')) },
          { label: t('reports.fields.igtfBaseBs'), value: formatBs(sumField(foreignRows, 'igtf_base_bs')) },
          { label: t('reports.fields.igtfUsd'), value: formatUsd(sumField(rows, 'igtf_usd')) },
          { label: t('reports.fields.igtfBs'), value: formatBs(sumField(rows, 'igtf_bs')) },
          { label: t('reports.fields.vesPayments'), value: formatBs(sumField(vesRows, 'amount_bs')) },
        ]}
      />
      <h3 className="report-section-title text-sm font-semibold uppercase tracking-wider text-muted-foreground mt-6 mb-3 print:text-black">
        {t('reports.fields.paymentMethodBreakdown')}
      </h3>
      <BookTable
        rows={[...byMethod.values()].map((row) => ({
          payment_method_label: paymentMethodLabel(row.method, t),
          records: row.count,
          amount_usd: row.usd,
          amount_bs: row.bs,
          igtf_usd: row.igtfUsd,
          igtf_bs: row.igtfBs,
        }))}
        columns={[
          { key: 'payment_method_label', label: t('reports.fields.paymentMethod') },
          { key: 'records', label: t('reports.fields.records'), align: 'right' },
          { key: 'amount_usd', label: t('reports.fields.amountUsd'), align: 'right', format: (v) => formatUsd(Number(v) || 0) },
          { key: 'amount_bs', label: t('reports.fields.amountBs'), align: 'right', format: (v) => formatBs(Number(v) || 0) },
          { key: 'igtf_usd', label: t('reports.fields.igtfUsd'), align: 'right', format: (v) => formatUsd(Number(v) || 0) },
          { key: 'igtf_bs', label: t('reports.fields.igtfBs'), align: 'right', format: (v) => formatBs(Number(v) || 0) },
        ]}
      />
      <h3 className="report-section-title text-sm font-semibold uppercase tracking-wider text-muted-foreground mt-6 mb-3 print:text-black">
        {t('reports.fields.igtfTransactions')}
      </h3>
      <BookTable
        rows={rows}
        totals={{
          date: t('reports.fields.totals'),
          igtf_base_usd: formatUsd(sumField(rows, 'igtf_base_usd')),
          igtf_usd: formatUsd(sumField(rows, 'igtf_usd')),
          igtf_bs: formatBs(sumField(rows, 'igtf_bs')),
        }}
        columns={[
          { key: 'date', label: t('reports.fields.date'), format: (v) => formatReportDate(v) },
          { key: 'document_number', label: t('reports.fields.documentNumber') },
          {
            key: 'payment_method_label',
            label: t('reports.fields.paymentMethod'),
            format: (v) => paymentMethodLabel(String(v ?? ''), t),
          },
          { key: 'currency', label: t('reports.fields.currency') },
          { key: 'amount_usd', label: t('reports.fields.amountUsd'), align: 'right', format: (v) => formatUsd(Number(v) || 0) },
          { key: 'amount_bs', label: t('reports.fields.amountBs'), align: 'right', format: (v) => formatBs(Number(v) || 0) },
          { key: 'igtf_usd', label: t('reports.fields.igtfUsd'), align: 'right', format: (v) => formatUsd(Number(v) || 0) },
          { key: 'igtf_bs', label: t('reports.fields.igtfBs'), align: 'right', format: (v) => formatBs(Number(v) || 0) },
        ]}
      />
    </>
  );
}
