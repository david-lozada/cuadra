'use client';

import { useMemo, useState } from 'react';
import { useI18n } from '@/i18n';
import type {
  DynamicGroupBy,
  DynamicMetric,
  DynamicReportResult,
  ReportCurrency,
} from '../models/dynamic-report.model';
import { GROUP_DOT_COLORS, groupByLabelKey, metricLabelKey } from '../lib/dynamic-report-catalog';
import {
  counterpartMoney,
  formatMetricValue,
  formatNumber,
  isMoneyValue,
  numericMetric,
} from '../lib/format-report-value';
import { ReportEmptyState } from './report-empty-state';

interface DynamicReportTableProps {
  result: DynamicReportResult | undefined;
  metrics: DynamicMetric[];
  groupBy: DynamicGroupBy;
  currency: ReportCurrency;
  bcvRate: number;
  period?: string;
}

export function DynamicReportTable({
  result,
  metrics,
  groupBy,
  currency,
  bcvRate,
  period,
}: DynamicReportTableProps) {
  const { t, tp } = useI18n();
  const [sortKey, setSortKey] = useState<string>('revenue');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const rows = useMemo(() => {
    const list = [...(result?.rows ?? [])];
    list.sort((a, b) => {
      const av = sortKey === 'label' ? a.label : sortKey === 'share' ? a.share : numericMetric(a.values[sortKey]);
      const bv = sortKey === 'label' ? b.label : sortKey === 'share' ? b.share : numericMetric(b.values[sortKey]);
      if (typeof av === 'string' && typeof bv === 'string') {
        return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      return sortDir === 'asc' ? Number(av) - Number(bv) : Number(bv) - Number(av);
    });
    return list;
  }, [result, sortKey, sortDir]);

  const toggleSort = (key: string) => {
    if (sortKey === key) setSortDir((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir(key === 'label' ? 'asc' : 'desc');
    }
  };

  if (result && rows.length === 0) {
    return <ReportEmptyState period={period} />;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="sticky top-0 bg-muted px-2 py-2 text-left text-[10.5px] font-semibold uppercase tracking-[0.6px] text-muted-foreground">
                <button type="button" onClick={() => toggleSort('label')}>
                  {t(groupByLabelKey(groupBy))}
                </button>
              </th>
              {metrics.map((metric) => (
                <th
                  key={metric}
                  className="sticky top-0 bg-muted px-2 py-2 text-right text-[10.5px] font-semibold uppercase tracking-[0.6px] text-muted-foreground"
                >
                  <button type="button" onClick={() => toggleSort(metric)}>
                    {t(metricLabelKey(metric))}
                  </button>
                </th>
              ))}
              <th className="sticky top-0 bg-muted px-2 py-2 text-right text-[10.5px] font-semibold uppercase tracking-[0.6px] text-muted-foreground">
                <button type="button" onClick={() => toggleSort('share')}>
                  {t('reports.builder.share')}
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.key} className="border-b border-border">
                <td className="h-8 px-2 text-[12.5px]">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-2 w-2 rounded-[2px]"
                      style={{ background: GROUP_DOT_COLORS[index % GROUP_DOT_COLORS.length] }}
                    />
                    <b className="font-semibold">{row.label}</b>
                  </div>
                </td>
                {metrics.map((metric) => {
                  const value = row.values[metric];
                  const money = isMoneyValue(value);
                  return (
                    <td key={metric} className="h-8 px-2 text-right text-[12.5px] tabular-nums">
                      {money && metric === 'revenue' ? (
                        <>
                          <div className="font-semibold">{formatMetricValue(metric, value, currency, bcvRate)}</div>
                          <div className="text-[10.5px] text-muted-foreground">
                            {counterpartMoney(value, currency, bcvRate)}
                          </div>
                        </>
                      ) : (
                        <span className={metric === 'cost' || metric === 'tax' ? 'text-muted-foreground' : ''}>
                          {formatMetricValue(metric, value, currency, bcvRate)}
                        </span>
                      )}
                    </td>
                  );
                })}
                <td className="h-8 w-[60px] px-2 text-right text-[12.5px] tabular-nums text-muted-foreground">
                  {formatNumber(row.share, 1)}%
                </td>
              </tr>
            ))}
          </tbody>
          {result && (
            <tfoot>
              <tr>
                <td className="h-[38px] bg-muted px-2 text-[12.5px] font-bold">
                  {tp('reports.builder.totalGroups', { count: String(result.groupCount) })}
                </td>
                {metrics.map((metric) => (
                  <td
                    key={metric}
                    className="h-[38px] bg-muted px-2 text-right text-[12.5px] font-bold tabular-nums"
                  >
                    {formatMetricValue(metric, result.totals[metric], currency, bcvRate)}
                  </td>
                ))}
                <td className="h-[38px] bg-muted px-2 text-right text-[12.5px] font-bold tabular-nums">
                  100%
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
