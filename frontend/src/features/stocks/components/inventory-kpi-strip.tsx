'use client';

import type { ReactNode } from 'react';
import { AlertTriangle, Package, Wallet, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { formatUsd, formatVes } from '@/features/stocks/lib/inventory-status';

interface InventoryKpiStripProps {
  productCount: number;
  categoryCount: number;
  inventoryValue: number;
  inventoryValueUsd: number | null;
  lowStockCount: number;
  outOfStockCount: number;
}

export function InventoryKpiStrip({
  productCount,
  categoryCount,
  inventoryValue,
  inventoryValueUsd,
  lowStockCount,
  outOfStockCount,
}: InventoryKpiStripProps) {
  const { t, tp, locale } = useI18n();

  return (
    <div className="mb-3 grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
      <KpiCell
        icon={<Package className="h-4 w-4" />}
        label={t('stocks.kpi.products')}
        value={productCount.toLocaleString(locale === 'en' ? 'en-US' : 'es-VE')}
        hint={tp('stocks.kpi.categories', { count: String(categoryCount) })}
      />
      <KpiCell
        icon={<Wallet className="h-4 w-4 text-highlight" />}
        label={t('stocks.kpi.value')}
        value={formatVes(inventoryValue, locale)}
        hint={inventoryValueUsd != null ? `≈ ${formatUsd(inventoryValueUsd, locale)}` : undefined}
        hintClass="text-highlight"
      />
      <KpiCell
        icon={<AlertTriangle className="h-4 w-4 text-warning" />}
        iconClass="bg-warning/10 text-warning"
        label={t('stocks.kpi.lowStock')}
        value={String(lowStockCount)}
        valueClass="text-warning"
        hint={t('stocks.kpi.belowMin')}
      />
      <KpiCell
        icon={<X className="h-4 w-4 text-destructive" />}
        iconClass="bg-destructive/10 text-destructive"
        label={t('stocks.kpi.outOfStock')}
        value={String(outOfStockCount)}
        valueClass="text-destructive"
        hint={t('stocks.kpi.needsPurchase')}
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
  hintClass,
  last,
}: {
  icon: ReactNode;
  iconClass?: string;
  label: string;
  value: string;
  valueClass?: string;
  hint?: string;
  hintClass?: string;
  last?: boolean;
}) {
  return (
    <div className={`flex items-center gap-3 border-border px-4 py-3 ${last ? '' : 'border-b lg:border-b-0 lg:border-r'} ${last ? '' : 'odd:border-r lg:odd:border-r-0'}`}>
      <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground ${iconClass ?? ''}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <div className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className={`font-heading text-lg font-bold tracking-tight tabular-nums ${valueClass ?? ''}`}>{value}</div>
      </div>
      {hint && (
        <span className={`ml-auto hidden truncate text-xs text-muted-foreground xl:inline ${hintClass ?? ''}`}>{hint}</span>
      )}
    </div>
  );
}
