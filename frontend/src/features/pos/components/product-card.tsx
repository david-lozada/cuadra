'use client';

import { Package } from 'lucide-react';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import type { LocalProduct } from '@/lib/sync/db';
import { formatBs, formatUsd, resolveProductPrices, stockTone } from '../lib/pos-pricing';

interface ProductCardProps {
  product: LocalProduct;
  categoryName?: string;
  exchangeRate: number;
  highlighted?: boolean;
  onAdd: (product: LocalProduct) => void;
}

export function ProductCard({
  product,
  categoryName,
  exchangeRate,
  highlighted,
  onAdd,
}: ProductCardProps) {
  const { t, tp } = useI18n();
  const tone = stockTone(product.stock, product.minStock);
  const outOfStock = tone === 'out';
  const { unitPrice, unitPriceUsd } = resolveProductPrices(product, exchangeRate);
  const meta = [product.code, categoryName].filter(Boolean).join(' · ');

  return (
    <button
      type="button"
      data-testid="product-result"
      disabled={outOfStock}
      onClick={() => {
        if (!outOfStock) onAdd(product);
      }}
      className={cn(
        'flex h-full w-full min-h-0 min-w-0 flex-col overflow-hidden rounded-[11px] border border-[#2e3843] bg-[#1c2229] p-[9px] text-left transition-colors',
        'hover:border-[#5eead4]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5eead4]/60',
        highlighted && 'border-[#5eead4] ring-1 ring-[#5eead4]/40',
        outOfStock && 'cursor-not-allowed opacity-[0.62]',
      )}
    >
      <div className="relative mb-2 grid min-h-11 flex-1 place-items-center rounded-lg bg-gradient-to-br from-[#262e37] to-[#1f262e]">
        <Package
          className={cn('h-7 w-7 text-[#93a1ae]', outOfStock && 'grayscale')}
          aria-hidden
        />
        <span className="absolute top-1.5 right-1.5">
          <span
            className={cn(
              'inline-flex h-[18px] items-center rounded-full border px-1.5 text-[10.5px] font-semibold tabular-nums',
              tone === 'out' && 'border-[rgba(252,165,165,.35)] bg-[#14181d] text-[#fca5a5]',
              tone === 'low' && 'border-[rgba(252,211,77,.35)] bg-[#14181d] text-[#fcd34d]',
              tone === 'ok' && 'border-[#2e3843] bg-[#14181d] text-[#a9b6c2]',
            )}
          >
            {outOfStock ? t('pos.stock.outOfStock') : tp('pos.stock.units', { count: String(product.stock) })}
          </span>
        </span>
      </div>
      <p className="truncate text-[12.5px] font-semibold leading-tight text-[#e6edf3]">{product.name}</p>
      {meta && <p className="mt-px truncate text-[11px] text-[#7d8b99]">{meta}</p>}
      <div className="mt-1.5 flex items-baseline justify-between gap-2">
        {outOfStock ? (
          <p className="text-[13px] font-semibold text-[#6b7886]">{t('pos.stock.noExistence')}</p>
        ) : (
          <>
            <p className="font-heading text-[14.5px] font-bold tabular-nums text-[#e6edf3]">{formatBs(unitPrice)}</p>
            {unitPriceUsd > 0 && (
              <p className="text-[11.5px] font-medium tabular-nums text-[#7dd3fc]">{formatUsd(unitPriceUsd)}</p>
            )}
          </>
        )}
      </div>
    </button>
  );
}
