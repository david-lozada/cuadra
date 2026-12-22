'use client';

import { useI18n } from '@/i18n';
import type {
  DynamicReportRow,
  DynamicVisualization,
  ReportCurrency,
} from '../models/dynamic-report.model';
import { formatMoney, numericMetric } from '../lib/format-report-value';

interface DynamicReportChartProps {
  rows: DynamicReportRow[];
  visualization: DynamicVisualization;
  currency: ReportCurrency;
  bcvRate: number;
  title: string;
}

function compact(value: number): string {
  if (Math.abs(value) >= 1000) {
    return `${(value / 1000).toLocaleString('es-VE', { maximumFractionDigits: 1 })}k`;
  }
  return value.toLocaleString('es-VE', { maximumFractionDigits: 0 });
}

export function DynamicReportChart({
  rows,
  visualization,
  currency,
  bcvRate,
  title,
}: DynamicReportChartProps) {
  const { t } = useI18n();
  if (visualization === 'table') return null;

  const width = 760;
  const height = 160;
  const left = 52;
  const right = 44;
  const top = 14;
  const bottom = 28;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const values = rows.map((row) => {
    const revenue = row.values.revenue ?? row.values.balance ?? row.values.inventory_value;
    if (revenue && typeof revenue !== 'number') {
      return currency === 'USD' ? revenue.usd : revenue.ves || revenue.usd * bcvRate;
    }
    return numericMetric(row.values.count);
  });
  const margins = rows.map((row) => numericMetric(row.values.margin));
  const maxValue = Math.max(...values, 1);
  const maxMargin = Math.max(...margins, 35);
  const minMargin = Math.min(...margins, 15);
  const slot = rows.length > 0 ? plotW / rows.length : plotW;
  const barW = Math.min(34, slot * 0.45);

  const yFor = (value: number) => top + plotH - (value / maxValue) * plotH;
  const yMargin = (value: number) => {
    const span = Math.max(maxMargin - minMargin, 1);
    return top + plotH - ((value - minMargin) / span) * plotH;
  };

  const linePoints = rows.map((row, index) => {
    const x = left + slot * index + slot / 2;
    const y =
      visualization === 'line'
        ? yFor(values[index] ?? 0)
        : yMargin(margins[index] ?? 0);
    return { x, y, row };
  });

  const linePath = linePoints
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`)
    .join(' ');

  return (
    <div className="rounded-xl border border-border bg-card px-4 pb-1.5 pt-3">
      <div className="mb-1 flex items-center justify-between gap-3">
        <div className="text-[13px] font-semibold">{title}</div>
        <div className="flex items-center gap-3.5 text-[11.5px] text-muted-foreground">
          {visualization !== 'line' && (
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-2.5 w-2.5 rounded-[3px] bg-primary" />
              {t('reports.builder.chart.primary')}
            </span>
          )}
          {visualization !== 'bars' && (
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-[3px] w-4 rounded-sm bg-[#fcd34d]" />
              {visualization === 'combined'
                ? t('reports.builder.metrics.margin')
                : t('reports.builder.chart.primary')}
            </span>
          )}
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">
            {t(`reports.builder.viz.${visualization}`)}
          </span>
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
          {t('reports.noResults')}
        </div>
      ) : (
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="160" className="block">
          {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
            const y = top + plotH - tick * plotH;
            return (
              <g key={tick}>
                <line
                  x1={left}
                  x2={width - right}
                  y1={y}
                  y2={y}
                  stroke="#2a333d"
                  strokeDasharray={tick === 0 ? '0' : '3 5'}
                />
                <text x={left - 8} y={y + 3.5} textAnchor="end" fill="#8b98a5" fontSize="10.5">
                  {compact(maxValue * tick)}
                </text>
              </g>
            );
          })}
          {visualization !== 'line' &&
            rows.map((row, index) => {
              const value = values[index] ?? 0;
              const x = left + slot * index + slot / 2 - barW / 2;
              const y = yFor(value);
              const h = Math.max(top + plotH - y, 2);
              return (
                <g key={row.key}>
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    rx="5"
                    fill="#5eead4"
                    opacity={index === 0 ? 1 : 0.82}
                  />
                  <text
                    x={x + barW / 2}
                    y={y - 6}
                    textAnchor="middle"
                    fill="#c9d4de"
                    fontSize="10"
                    fontFamily="ui-monospace, monospace"
                  >
                    {compact(value)}
                  </text>
                </g>
              );
            })}
          {visualization !== 'bars' && (
            <>
              <path d={linePath} fill="none" stroke="#fcd34d" strokeWidth="2" strokeLinecap="round" />
              {linePoints.map((point) => (
                <circle
                  key={point.row.key}
                  cx={point.x}
                  cy={point.y}
                  r="3.6"
                  fill="#14181d"
                  stroke="#fcd34d"
                  strokeWidth="2"
                />
              ))}
            </>
          )}
          {rows.map((row, index) => (
            <text
              key={`${row.key}-label`}
              x={left + slot * index + slot / 2}
              y={height - 8}
              textAnchor="middle"
              fill="#8b98a5"
              fontSize="10.5"
            >
              {rows.length > 10
                ? row.label.slice(5)
                : row.label.length > 12
                  ? `${row.label.slice(0, 11)}…`
                  : row.label}
            </text>
          ))}
        </svg>
      )}
      <span className="sr-only">
        {rows[0]
          ? formatMoney(
              (rows[0].values.revenue as { usd: number; ves: number }) ?? { usd: 0, ves: 0 },
              currency,
              bcvRate,
            )
          : ''}
      </span>
    </div>
  );
}
