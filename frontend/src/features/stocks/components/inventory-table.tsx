'use client';

import Link from 'next/link';
import { MoreHorizontal, Package, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import type { Product } from '@/features/products/models/product.model';
import { InventoryStatusTag } from '@/features/stocks/components/inventory-status-tag';
import { StockHealthBar } from '@/features/stocks/components/stock-health-bar';
import {
  formatUsd,
  formatVes,
  inventoryStatus,
  productMinStock,
  usdReference,
} from '@/features/stocks/lib/inventory-status';
import { useI18n } from '@/i18n';
import { TableKeyboardRoot } from '@/components/ui/table-keyboard-root';

interface InventoryTableProps {
  products: Product[];
  loading: boolean;
  selectedId: string | null;
  checkedIds: Set<string>;
  bcvRate: number;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onSelect: (product: Product) => void;
  onToggleCheck: (id: string) => void;
  onToggleCheckAll: () => void;
  catalogEmpty?: boolean;
}

export function InventoryTable({
  products,
  loading,
  selectedId,
  checkedIds,
  bcvRate,
  page,
  pageSize,
  total,
  onPageChange,
  onSelect,
  onToggleCheck,
  onToggleCheckAll,
  catalogEmpty = false,
}: InventoryTableProps) {
  const { t, tp, locale } = useI18n();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const allChecked = products.length > 0 && products.every((p) => checkedIds.has(p.id));

  if (loading) {
    return (
      <div className="space-y-2 rounded-xl border border-border bg-card p-4" aria-busy="true">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card">
        <EmptyState
          icon={Package}
          title={t('stocks.emptyProducts')}
          description={catalogEmpty ? t('stocks.emptyProductsHint') : t('stocks.emptyFilteredHint')}
          action={
            catalogEmpty ? (
              <Button asChild>
                <Link href="/products">{t('stocks.emptyProductsCta')}</Link>
              </Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <TableKeyboardRoot
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
      data-testid="stocks-table"
      onPagePrev={() => onPageChange(page - 1)}
      onPageNext={() => onPageChange(page + 1)}
      canPagePrev={page > 1}
      canPageNext={page < totalPages}
    >
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse" aria-label={t('stocks.tableLabel')}>
          <thead>
            <tr className="bg-elevated/60 text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
              <th className="w-9 px-2.5 py-2.5">
                <SelectBox checked={allChecked} onChange={onToggleCheckAll} label={t('stocks.selectAll')} />
              </th>
              <th className="px-2.5 py-2.5">{t('stocks.field.product')}</th>
              <th className="px-2.5 py-2.5">{t('products.field.code')}</th>
              <th className="px-2.5 py-2.5">{t('products.field.category')}</th>
              <th className="px-2.5 py-2.5">{t('stocks.field.stockLevel')}</th>
              <th className="px-2.5 py-2.5 text-right">{t('stocks.field.min')}</th>
              <th className="px-2.5 py-2.5 text-right">{t('stocks.field.price')}</th>
              <th className="px-2.5 py-2.5 text-right">{t('stocks.field.usdRef')}</th>
              <th className="px-2.5 py-2.5">{t('stocks.field.status')}</th>
              <th className="w-9 px-2.5 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const selected = product.id === selectedId;
              const usd = usdReference(product, bcvRate);
              return (
                <tr
                  key={product.id}
                  tabIndex={0}
                  className={`cursor-pointer border-b border-border/70 text-[12.5px] last:border-b-0 ${
                    selected ? 'bg-primary/10 shadow-[inset_3px_0_0_var(--primary)]' : 'hover:bg-muted/40'
                  }`}
                  onClick={() => onSelect(product)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelect(product);
                    }
                  }}
                >
                  <td className="px-2.5 py-0" onClick={(e) => e.stopPropagation()}>
                    <SelectBox
                      checked={checkedIds.has(product.id)}
                      onChange={() => onToggleCheck(product.id)}
                      label={tp('stocks.selectProduct', { name: product.name })}
                    />
                  </td>
                  <td className="h-[39px] px-2.5">
                    <div className="flex items-center gap-2">
                      <ProductThumb product={product} />
                      <span className="font-semibold">{product.name}</span>
                    </div>
                  </td>
                  <td className="px-2.5 font-mono text-[11.5px] text-muted-foreground">{product.code}</td>
                  <td className="px-2.5 text-muted-foreground">{product.category?.name ?? t('products.uncategorized')}</td>
                  <td className="px-2.5">
                    <StockHealthBar product={product} />
                  </td>
                  <td className="px-2.5 text-right tabular-nums text-muted-foreground">{productMinStock(product)}</td>
                  <td className="px-2.5 text-right tabular-nums">{formatVes(product.price ?? 0, locale)}</td>
                  <td className="px-2.5 text-right tabular-nums text-highlight">{formatUsd(usd, locale)}</td>
                  <td className="px-2.5">
                    <InventoryStatusTag status={inventoryStatus(product)} />
                  </td>
                  <td className="px-2.5 text-muted-foreground">
                    {selected ? <Pencil className="h-3.5 w-3.5" /> : <MoreHorizontal className="h-3.5 w-3.5" />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 p-3 md:hidden">
        {products.map((product) => {
          const selected = product.id === selectedId;
          return (
            <button
              key={product.id}
              type="button"
              onClick={() => onSelect(product)}
              className={`w-full rounded-xl border p-3 text-left ${
                selected ? 'border-primary/55 bg-primary/10' : 'border-border bg-background'
              }`}
            >
              <div className="flex items-start gap-2">
                <ProductThumb product={product} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{product.name}</div>
                  <div className="font-mono text-[11px] text-muted-foreground">{product.code}</div>
                </div>
                <InventoryStatusTag status={inventoryStatus(product)} />
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <StockHealthBar product={product} />
                <span className="text-sm tabular-nums">{formatVes(product.price ?? 0, locale)}</span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-border px-3.5 py-2.5 text-xs text-muted-foreground">
        <span className="tabular-nums">{tp('stocks.showing', { start: String(start), end: String(end), total: String(total) })}</span>
        <div className="flex gap-1">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            {t('common.previous')}
          </Button>
          <span className="grid min-w-7 place-items-center rounded-md border border-border bg-muted px-2 tabular-nums text-foreground">
            {page}
          </span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
            {t('common.next')}
          </Button>
        </div>
      </div>
    </TableKeyboardRoot>
  );
}

function ProductThumb({ product }: { product: Product }) {
  if (product.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={product.image} alt="" className="h-7 w-7 rounded-md object-cover" />
    );
  }
  return (
    <span className="grid h-7 w-7 place-items-center rounded-md bg-muted text-muted-foreground">
      <Package className="h-3.5 w-3.5" />
    </span>
  );
}

function SelectBox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`inline-block h-[15px] w-[15px] rounded-[4px] border-[1.5px] align-middle ${
        checked ? 'border-primary bg-primary' : 'border-muted-foreground/50'
      }`}
    />
  );
}
