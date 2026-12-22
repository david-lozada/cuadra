'use client';

import type { ReactNode } from 'react';
import { FileText, ShoppingCart, Truck } from 'lucide-react';
import { useI18n } from '@/i18n';
import type { PurchaseOrderKpis } from '../lib/purchase-order-view';

interface PurchaseOrdersKpiStripProps {
  kpis: PurchaseOrderKpis;
}

export function PurchaseOrdersKpiStrip({ kpis }: PurchaseOrdersKpiStripProps) {
  const { t, tp, locale } = useI18n();
  const numberLocale = locale === 'en' ? 'en-US' : 'es-VE';

  return (
    <div className="grid overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-3">
      <KpiCell
        icon={<ShoppingCart className="h-4 w-4" />}
        label={t('purchaseOrders.kpi.month')}
        value={kpis.monthCount.toLocaleString(numberLocale)}
        hint={kpis.monthLabel || t('purchaseOrders.kpi.allMonths')}
      />
      <KpiCell
        icon={<Truck className="h-4 w-4" />}
        iconClass="bg-highlight/10 text-highlight"
        label={t('purchaseOrders.kpi.pending')}
        value={kpis.pendingCount.toLocaleString(numberLocale)}
        valueClass="text-highlight"
        hint={tp('purchaseOrders.kpi.pendingUnits', { count: kpis.pendingUnits.toLocaleString(numberLocale) })}
      />
      <KpiCell
        icon={<FileText className="h-4 w-4" />}
        label={t('purchaseOrders.kpi.drafts')}
        value={kpis.draftCount.toLocaleString(numberLocale)}
        hint={t('purchaseOrders.kpi.unissued')}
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
    <div className={`flex items-center gap-3 border-border px-4 py-3 ${last ? '' : 'border-b sm:border-b-0 sm:border-r'}`}>
      <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground ${iconClass ?? ''}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase leading-tight tracking-wide text-muted-foreground">{label}</div>
        <div className={`font-heading text-lg font-bold tracking-tight tabular-nums ${valueClass ?? ''}`}>{value}</div>
      </div>
      {hint && <span className="ml-auto hidden truncate text-xs capitalize text-muted-foreground xl:inline">{hint}</span>}
    </div>
  );
}
