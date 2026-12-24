'use client';

import { Download, Plus, Search, Upload } from 'lucide-react';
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
import type { ProductStatusFilter } from '@/features/products/lib/product-catalog';
import { usePlanLevel } from '@/hooks/use-plan-level';
import { useI18n } from '@/i18n';
import type { ReactNode } from 'react';
import { SearchShortcutHint } from '@/components/ui/search-shortcut-hint';

interface ProductsToolbarProps {
  search: string;
  categoryId: string;
  status: ProductStatusFilter;
  categories: { id: string; name: string }[];
  counts: { total: number; active: number; inactive: number; low: number };
  bcvRate: number;
  onSearch: (value: string) => void;
  onCategory: (value: string) => void;
  onStatus: (value: ProductStatusFilter) => void;
  onExport: () => void;
  onImport: () => void;
  onCreate: () => void;
  children?: ReactNode;
}

export function ProductsToolbar({
  search,
  categoryId,
  status,
  categories,
  counts,
  bcvRate,
  onSearch,
  onCategory,
  onStatus,
  onExport,
  onImport,
  onCreate,
  children,
}: ProductsToolbarProps) {
  const { t, tp, locale } = useI18n();
  const canWriteByPlan = usePlanLevel('basico');
  const rateLabel =
    bcvRate > 0
      ? bcvRate.toLocaleString(locale === 'en' ? 'en-US' : 'es-VE', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : '—';

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-sm text-muted-foreground">{tp('products.subtitle', { rate: rateLabel })}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={onExport}>
            <Download className="h-3.5 w-3.5" />
            {t('products.export')}
          </Button>
          {canWriteByPlan && (
            <RoleGuard minLevel={60}>
              <Button variant="outline" onClick={onImport} data-testid="import-btn">
                <Upload className="h-3.5 w-3.5" />
                {t('products.import.action')}
              </Button>
            </RoleGuard>
          )}
          {canWriteByPlan && (
            <RoleGuard minLevel={60}>
              <Button onClick={onCreate} data-testid="create-btn">
                <Plus className="h-3.5 w-3.5" />
                {t('products.new')}
              </Button>
            </RoleGuard>
          )}
        </div>
      </div>

      {children}

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative w-full lg:w-[290px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9 pr-9"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={t('products.searchPlaceholder')}
            aria-label={t('common.search')}
            data-testid="search-input"
            data-table-search=""
          />
          {!search ? <SearchShortcutHint /> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <FilterChip active={status === 'all'} onClick={() => onStatus('all')} label={t('products.filter.all')} count={counts.total} />
          <FilterChip active={status === 'active'} onClick={() => onStatus('active')} label={t('products.filter.active')} count={counts.active} />
          <FilterChip
            active={status === 'inactive'}
            onClick={() => onStatus('inactive')}
            label={t('products.filter.inactive')}
            count={counts.inactive}
          />
          <FilterChip active={status === 'low'} onClick={() => onStatus('low')} label={t('products.filter.low')} count={counts.low} />
        </div>
        <div className="lg:ml-auto">
          <Select value={categoryId} onValueChange={onCategory}>
            <SelectTrigger className="h-8 min-w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('products.categoryAll')}</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name}
                </SelectItem>
              ))}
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
