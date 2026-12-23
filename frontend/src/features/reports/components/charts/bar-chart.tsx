'use client';

import { useI18n } from '@/i18n';

interface BarChartData {
  label: string;
  value: number;
}

interface BarChartProps {
  data: BarChartData[];
  valueFormatter?: (value: number) => string;
  className?: string;
}

export function BarChart({ data, valueFormatter, className }: BarChartProps) {
  const { t } = useI18n();
  const maxValue = data.length > 0 ? Math.max(...data.map((d) => d.value), 1) : 1;

  if (data.length === 0) {
    return (
      <div className={`flex h-32 items-center justify-center text-sm text-muted-foreground ${className ?? ''}`}>
        {t('reports.charts.noData')}
      </div>
    );
  }

  const formatValue = valueFormatter ?? ((v: number) => String(v));

  return (
    <div className={`overflow-x-auto ${className ?? ''}`}>
      <div className="flex h-36 min-w-full items-end gap-3">
        {data.map((d) => (
          <div key={d.label} className="flex h-full min-w-[3.25rem] flex-1 flex-col items-center justify-end gap-1">
            <span className="text-xs font-medium tabular-nums">{formatValue(d.value)}</span>
            <div
              className="w-full rounded-t transition-all"
              style={{
                height: `${(d.value / maxValue) * 100}%`,
                minHeight: '4px',
                backgroundColor: 'var(--chart-1)',
              }}
            />
            <span className="max-w-full truncate text-[10px] text-muted-foreground" title={d.label}>
              {d.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
