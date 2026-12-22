import { useI18n } from '@/i18n';
import type { MonthlySale } from '../models/dashboard-analytics.model';

interface Props {
  data: MonthlySale[];
  totalSales?: number;
  totalRevenue?: number;
  compact?: boolean;
}

function formatMonth(month: string | null) {
  if (!month) return '—';
  const [y, m] = month.split('-');
  const date = new Date(Number(y), Number(m) - 1);
  return date.toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
}

export function SalesTrendsPanel({ data, totalSales, totalRevenue, compact = false }: Props) {
  const { t } = useI18n();
  const maxCount = data.length > 0 ? Math.max(...data.map((d) => d.count), 1) : 1;
  const showTotals = !compact && totalSales !== undefined && totalRevenue !== undefined;

  return (
    <div className={compact ? 'space-y-2' : 'space-y-4'} data-testid="sales-trend-chart">
      {showTotals ? (
        <div className="flex gap-6 text-sm">
          <div>
            <span className="text-muted-foreground">{t('dashboard.analytics.totalSales')}: </span>
            <span className="font-medium tabular-nums">{totalSales}</span>
          </div>
          <div>
            <span className="text-muted-foreground">{t('dashboard.analytics.totalRevenue')}: </span>
            <span className="font-medium tabular-nums">Bs. {totalRevenue.toFixed(2)}</span>
          </div>
        </div>
      ) : null}
      {data.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('dashboard.analytics.noSales')}</p>
      ) : (
        <div className={`flex items-end gap-3 ${compact ? 'h-24' : 'h-32'}`}>
          {data.map((d) => (
            <div key={d.month} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
              <span className="text-xs font-medium tabular-nums">{d.count}</span>
              <div
                className="w-full rounded-t transition-all"
                style={{
                  height: `${(d.count / maxCount) * 100}%`,
                  minHeight: '4px',
                  backgroundColor: 'var(--chart-1)',
                }}
              />
              <span className="text-[10px] text-muted-foreground">{formatMonth(d.month)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
