'use client';

import type { ReactNode } from 'react';
import { AlertTriangle, Check, Package, Percent } from 'lucide-react';
import { useI18n } from '@/i18n';
import { formatMargin } from '@/features/products/lib/product-catalog';

interface ProductsKpiStripProps {
  total: number;
  categoryCount: number;
  active: number;
  inactive: number;
  avgMargin: number;
  lowStock: number;
}

export function ProductsKpiStrip({
  total,
  categoryCount,
  active,
  inactive,
  avgMargin,
  lowStock,
}: ProductsKpiStripProps) {
  const { t, tp, locale } = useI18n();
  const numberLocale = locale === 'en' ? 'en-US' : 'es-VE';

  return (
    <div className="mb-3 grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
      <KpiCell
        icon={<Package className="h-4 w-4" />}
        label={t('products.kpi.total')}
        value={total.toLocaleString(numberLocale)}
        hint={tp('products.kpi.categories', { count: String(categoryCount) })}
      />
      <KpiCell
        icon={<Check className="h-4 w-4 text-primary" />}
        label={t('products.kpi.active')}
        value={active.toLocaleString(numberLocale)}
        hint={tp('products.kpi.inactiveCount', { count: String(inactive) })}
      />
      <KpiCell
        icon={<Percent className="h-4 w-4 text-highlight" />}
        label={t('products.kpi.avgMargin')}
        value={formatMargin(avgMargin, locale)}
        hint={t('products.kpi.onCost')}
      />
      <KpiCell
        icon={<AlertTriangle className="h-4 w-4 text-warning" />}
        iconClass="bg-warning/10 text-warning"
        label={t('products.kpi.lowStock')}
        value={String(lowStock)}
        valueClass="text-warning"
        hint={t('products.kpi.belowMin')}
        last
      />
    </div>
  );
}

function KpiCell({
  icon,
  iconClass,
  label,
  value,
  valueClass,
  hint,
  last,
}: {
  icon: ReactNode;
  iconClass?: string;
  label: string;
  value: string;
  valueClass?: string;
  hint?: string;
  last?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 border-border px-4 py-3 ${
        last ? '' : 'border-b lg:border-b-0 lg:border-r'
      } ${last ? '' : 'odd:border-r lg:odd:border-r-0'}`}
    >
      <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground ${iconClass ?? ''}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <div className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className={`font-heading text-lg font-bold tracking-tight tabular-nums ${valueClass ?? ''}`}>{value}</div>
      </div>
      {hint && <span className="ml-auto hidden truncate text-xs text-muted-foreground xl:inline">{hint}</span>}
    </div>
  );
}
