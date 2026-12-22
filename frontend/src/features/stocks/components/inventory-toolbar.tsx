'use client';

import { Download, Layers, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RoleGuard } from '@/components/ui/role-guard';
import { usePlanLevel } from '@/hooks/use-plan-level';
import type { InventoryFilter, InventorySort } from '@/features/stocks/lib/inventory-status';
import { useI18n } from '@/i18n';
import type { ReactNode } from 'react';

interface InventoryToolbarProps {
  search: string;
  filter: InventoryFilter;
  categoryId: string;
  sort: InventorySort;
  categories: { id: string; name: string }[];
  categoriesUnavailable?: boolean;
  counts: { total: number; low: number; out: number; available: number };
  onSearch: (value: string) => void;
  onFilter: (value: InventoryFilter) => void;
  onCategory: (value: string) => void;
  onSort: (value: InventorySort) => void;
  onExport: () => void;
  onAdjust: () => void;
  onCreateProduct: () => void;
  children?: ReactNode;
}

export function InventoryToolbar({
  search,
  filter,
  categoryId,
  sort,
  categories,
  categoriesUnavailable = false,
  counts,
  onSearch,
  onFilter,
  onCategory,
  onSort,
  onExport,
  onAdjust,
  onCreateProduct,
  children,
}: InventoryToolbarProps) {
  const { t } = useI18n();
  const canWriteProducts = usePlanLevel('starter');
  const canWriteStock = usePlanLevel('professional');

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-sm text-muted-foreground">{t('stocks.subtitle')}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={onExport}>
            <Download className="h-3.5 w-3.5" />
            {t('stocks.export')}
          </Button>
          <RoleGuard minLevel={60}>
            {canWriteStock && (
              <Button variant="outline" onClick={onAdjust}>
                <Layers className="h-3.5 w-3.5" />
                {t('stocks.adjust')}
              </Button>
            )}
            {canWriteProducts && (
              <Button onClick={onCreateProduct}>
                <Plus className="h-3.5 w-3.5" />
                {t('products.new')}
              </Button>
            )}
          </RoleGuard>
        </div>
      </div>

      {children}

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative w-full lg:w-[280px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={t('stocks.searchPlaceholder')}
            aria-label={t('common.search')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <FilterChip active={filter === 'all'} onClick={() => onFilter('all')} label={t('stocks.filter.all')} count={counts.total} />
          <FilterChip active={filter === 'low'} onClick={() => onFilter('low')} label={t('stocks.filter.low')} count={counts.low} />
          <FilterChip active={filter === 'out'} onClick={() => onFilter('out')} label={t('stocks.filter.out')} count={counts.out} />
          <FilterChip
            active={filter === 'available'}
            onClick={() => onFilter('available')}
            label={t('stocks.filter.available')}
            count={counts.available}
          />
        </div>
        <div className="flex flex-wrap gap-2 lg:ml-auto">
          {!categoriesUnavailable && (
            <Select value={categoryId} onValueChange={onCategory}>
              <SelectTrigger className="h-8" aria-label={t('stocks.categoryAll')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('stocks.categoryAll')}</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={sort} onValueChange={(v) => onSort(v as InventorySort)}>
            <SelectTrigger className="h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="status">{t('stocks.sort.status')}</SelectItem>
              <SelectItem value="name">{t('stocks.sort.name')}</SelectItem>
              <SelectItem value="stock">{t('stocks.sort.stock')}</SelectItem>
              <SelectItem value="price">{t('stocks.sort.price')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </>
  );
}

function FilterChip({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-[30px] items-center gap-1.5 rounded-full border px-3 text-[12.5px] ${
        active
          ? 'border-primary/55 bg-primary/12 font-semibold text-primary'
          : 'border-border bg-card font-medium text-muted-foreground'
      }`}
    >
      {label}
      <b className={`text-[10.5px] tabular-nums ${active ? 'text-primary' : 'text-muted-foreground'}`}>{count}</b>
    </button>
  );
}
