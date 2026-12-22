'use client';

import type { Product } from '@/features/products/models/product.model';
import {
  inventoryStatus,
  productMinStock,
  productStock,
  stockBarPercent,
} from '@/features/stocks/lib/inventory-status';

const BAR_COLOR = {
  available: 'bg-primary/75',
  low: 'bg-warning',
  out: 'bg-destructive',
} as const;

export function StockHealthBar({ product }: { product: Product }) {
  const status = inventoryStatus(product);
  const stock = productStock(product);
  const minStock = productMinStock(product);
  const percent = stockBarPercent(product);

  return (
    <div className="flex items-center gap-2">
      <span
        className={`inline-block h-1.5 w-[84px] overflow-hidden rounded-full bg-muted ${
          status === 'out' ? 'shadow-[inset_0_0_0_1px_rgba(252,165,165,0.55)]' : ''
        }`}
      >
        <span className={`block h-full rounded-full ${BAR_COLOR[status]}`} style={{ width: `${percent}%` }} />
      </span>
      <b className="w-6 text-right text-sm font-semibold tabular-nums">{stock}</b>
      <span className="text-xs tabular-nums text-muted-foreground">/ {minStock}</span>
    </div>
  );
}
