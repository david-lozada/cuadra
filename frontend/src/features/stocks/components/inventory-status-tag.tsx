'use client';

import { useI18n } from '@/i18n';
import type { InventoryStatus } from '@/features/stocks/lib/inventory-status';

const TAG_CLASS: Record<InventoryStatus, string> = {
  available: 'bg-primary/12 text-primary',
  low: 'bg-warning/12 text-warning',
  out: 'bg-destructive/13 text-destructive',
};

export function InventoryStatusTag({ status }: { status: InventoryStatus }) {
  const { t } = useI18n();
  return (
    <span className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold ${TAG_CLASS[status]}`}>
      {t(`stocks.status.${status}`)}
    </span>
  );
}
