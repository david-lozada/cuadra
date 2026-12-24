'use client';

import { Package, Pencil, Printer, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TableActionTooltip } from '@/components/ui/table-action-tooltip';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import type { Product } from '@/features/products/models/product.model';
import {
  formatMargin,
  formatUsd,
  formatVes,
  productCostUsd,
  productMargin,
  productMinStock,
  productPvpUsd,
  productPvpVes,
  productStock,
  stockTone,
} from '@/features/products/lib/product-catalog';
import { useI18n } from '@/i18n';
import { TableKeyboardRoot } from '@/components/ui/table-keyboard-root';

interface ProductsTableProps {
  products: Product[];
  loading: boolean;
  selectedId: string | null;
  checkedIds: Set<string>;
  bcvRate: number;
  page: number;
  pageSize: number;
  total: number;
  canEdit: boolean;
  canDelete: boolean;
  onPageChange: (page: number) => void;
  onSelect: (product: Product) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onPrintLabel: (product: Product) => void;
  onToggleCheck: (id: string) => void;
  onToggleCheckAll: () => void;
}

export function ProductsTable({
  products,
  loading,
  selectedId,
  checkedIds,
  bcvRate,
  page,
  pageSize,
  total,
  canEdit,
  canDelete,
  onPageChange,
  onSelect,
  onEdit,
  onDelete,
  onPrintLabel,
  onToggleCheck,
  onToggleCheckAll,
}: ProductsTableProps) {
  const { t, tp, locale } = useI18n();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const allChecked = products.length > 0 && products.every((p) => checkedIds.has(p.id));
  const mixed = products.some((p) => checkedIds.has(p.id)) && !allChecked;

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
      <div className="rounded-xl border border-border bg-card" data-testid="products-table">
        <EmptyState icon={Package} title={t('products.empty')} description={t('products.emptyHint')} />
      </div>
    );
  }

  return (
    <TableKeyboardRoot
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
      data-testid="products-table"
      onPagePrev={() => onPageChange(page - 1)}
      onPageNext={() => onPageChange(page + 1)}
      canPagePrev={page > 1}
      canPageNext={page < totalPages}
    >
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full border-collapse" aria-label={t('products.tableLabel')}>
          <thead>
            <tr className="bg-elevated/60 text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
              <th className="w-9 px-2.5 py-2.5">
                <SelectBox
                  checked={allChecked}
                  mixed={mixed}
                  onChange={onToggleCheckAll}
                  label={t('products.selectAll')}
                />
              </th>
              <th className="px-2.5 py-2.5">{t('products.field.productCode')}</th>
              <th className="px-2.5 py-2.5">{t('products.field.category')}</th>
              <th className="px-2.5 py-2.5 text-right">{t('products.field.costUsd')}</th>
              <th className="px-2.5 py-2.5 text-right">{t('products.field.pvpUsd')}</th>
              <th className="px-2.5 py-2.5 text-right">{t('products.field.marginShort')}</th>
              <th className="px-2.5 py-2.5">{t('products.field.stock')}</th>
              <th className="px-2.5 py-2.5">{t('products.field.status')}</th>
              <th className="w-[104px] px-2.5 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const selected = product.id === selectedId;
              const checked = checkedIds.has(product.id);
              const tone = stockTone(product);
              const stock = productStock(product);
              const pvpUsd = productPvpUsd(product, bcvRate);
              const pvpVes = productPvpVes(product, bcvRate);
              const margin = productMargin(product);
              return (
                <tr
                  key={product.id}
                  tabIndex={0}
                  className={`cursor-pointer border-b border-border/70 text-[12.5px] last:border-b-0 ${
                    selected
                      ? 'bg-primary/10 shadow-[inset_3px_0_0_var(--primary)]'
                      : checked
                        ? 'bg-primary/[0.035]'
                        : 'hover:bg-muted/40'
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
                      checked={checked}
                      onChange={() => onToggleCheck(product.id)}
                      label={tp('products.selectProduct', { name: product.name })}
                    />
                  </td>
                  <td className="h-11 px-2.5">
                    <div className="flex items-center gap-2.5">
                      <ProductThumb product={product} />
                      <div className="min-w-0">
                        <div className={`truncate font-semibold ${product.available ? '' : 'text-muted-foreground'}`}>
                          {product.name}
                        </div>
                        <div className="mt-px font-mono text-[10.5px] text-muted-foreground">{product.code}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-2.5">
                    <span className="inline-flex h-[21px] items-center rounded-md border border-border bg-muted px-2 text-[11.5px] font-medium text-foreground/80">
                      {product.category?.name ?? t('products.uncategorized')}
                    </span>
                  </td>
                  <td className="px-2.5 text-right tabular-nums text-muted-foreground">{formatUsd(productCostUsd(product), locale)}</td>
                  <td className="px-2.5 text-right">
                    <div className="font-semibold tabular-nums">{formatUsd(pvpUsd, locale)}</div>
                    <div className="mt-px text-[11px] tabular-nums text-muted-foreground">{formatVes(pvpVes, locale)}</div>
                  </td>
                  <td className={`px-2.5 text-right tabular-nums ${margin < 24 ? 'text-warning' : 'text-foreground/80'}`}>
                    {formatMargin(margin, locale)}
                  </td>
                  <td className="px-2.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-block h-[7px] w-[7px] rounded-full ${
                          tone === 'ok' ? 'bg-primary' : tone === 'low' ? 'bg-warning' : 'bg-destructive'
                        }`}
                      />
                      <b
                        className={`tabular-nums font-semibold ${
                          tone === 'ok' ? '' : tone === 'low' ? 'text-warning' : 'text-destructive'
                        }`}
                      >
                        {stock}
                      </b>
                      <span className="text-[11px] tabular-nums text-muted-foreground">
                        {tp('products.minStockShort', { min: String(productMinStock(product)) })}
                      </span>
                    </div>
                  </td>
                  <td className="px-2.5">
                    <span
                      className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold ${
                        product.available ? 'bg-primary/12 text-primary' : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {product.available ? t('products.status.active') : t('products.status.inactive')}
                    </span>
                  </td>
                  <td className="px-2.5" onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end gap-1 text-muted-foreground">
                      <TableActionTooltip label={t('products.labels.printOne')}>
                        <button
                          type="button"
                          data-testid="print-label-btn"
                          className="grid h-[26px] w-[26px] place-items-center rounded-md hover:bg-muted hover:text-foreground"
                          aria-label={t('products.labels.printOne')}
                          onClick={() => onPrintLabel(product)}
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                      </TableActionTooltip>
                      {canEdit && (
                        <TableActionTooltip label={t('products.edit')}>
                          <button
                            type="button"
                            data-testid="edit-btn"
                            className="grid h-[26px] w-[26px] place-items-center rounded-md hover:bg-muted hover:text-foreground"
                            aria-label={t('products.edit')}
                            onClick={() => onEdit(product)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </TableActionTooltip>
                      )}
                      {canDelete && (
                        <TableActionTooltip label={t('common.delete')}>
                          <button
                            type="button"
                            data-testid="delete-btn"
                            className="grid h-[26px] w-[26px] place-items-center rounded-md hover:bg-muted hover:text-foreground"
                            aria-label={t('common.delete')}
                            onClick={() => onDelete(product)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </TableActionTooltip>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 p-3 lg:hidden">
        {products.map((product) => {
          const selected = product.id === selectedId;
          const checked = checkedIds.has(product.id);
          const tone = stockTone(product);
          return (
            <div
              key={product.id}
              className={`w-full rounded-xl border p-3 text-left ${
                selected ? 'border-primary/55 bg-primary/10' : 'border-border bg-background'
              }`}
            >
              <div className="flex items-start gap-2">
                <div className="pt-1" onClick={(e) => e.stopPropagation()}>
                  <SelectBox
                    checked={checked}
                    onChange={() => onToggleCheck(product.id)}
                    label={tp('products.selectProduct', { name: product.name })}
                  />
                </div>
                <button type="button" className="flex min-w-0 flex-1 items-start gap-2 text-left" onClick={() => onSelect(product)}>
                <ProductThumb product={product} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{product.name}</div>
                  <div className="font-mono text-[11px] text-muted-foreground">{product.code}</div>
                </div>
                <span
                  className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold ${
                    product.available ? 'bg-primary/12 text-primary' : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {product.available ? t('products.status.active') : t('products.status.inactive')}
                </span>
                </button>
              </div>
              <button type="button" className="mt-2 flex w-full items-center justify-between gap-2 text-sm" onClick={() => onSelect(product)}>
                <span className={`tabular-nums ${tone === 'ok' ? '' : tone === 'low' ? 'text-warning' : 'text-destructive'}`}>
                  {productStock(product)} · {formatUsd(productPvpUsd(product, bcvRate), locale)}
                </span>
                <span className="tabular-nums text-muted-foreground">{formatVes(productPvpVes(product, bcvRate), locale)}</span>
              </button>
              <button
                type="button"
                data-testid="print-label-btn"
                className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-primary"
                onClick={() => onPrintLabel(product)}
              >
                <Printer className="h-3.5 w-3.5" />
                {t('products.labels.printOne')}
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-border px-3.5 py-2.5 text-xs text-muted-foreground">
        <span className="tabular-nums">{tp('products.showing', { start: String(start), end: String(end), total: String(total) })}</span>
        <div className="flex items-center gap-3">
          <span>
            {t('products.rowsPerPage')} <b className="text-foreground/80">{pageSize}</b>
          </span>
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
      </div>
    </TableKeyboardRoot>
  );
}

function ProductThumb({ product }: { product: Product }) {
  if (product.image) {
    return (
      <span
        aria-hidden="true"
        className="h-7 w-7 rounded-lg bg-cover bg-center"
        style={{ backgroundImage: `url(${JSON.stringify(product.image)})` }}
      />
    );
  }
  return (
    <span className="grid h-7 w-7 place-items-center rounded-lg border border-border bg-muted text-muted-foreground">
      <Package className="h-3.5 w-3.5" />
    </span>
  );
}

function SelectBox({
  checked,
  mixed,
  onChange,
  label,
}: {
  checked: boolean;
  mixed?: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={mixed ? 'mixed' : checked}
      aria-label={label}
      onClick={onChange}
      className={`inline-block h-[15px] w-[15px] rounded-[4px] border-[1.5px] align-middle ${
        checked || mixed ? 'border-primary bg-primary' : 'border-muted-foreground/50'
      }`}
    />
  );
}
