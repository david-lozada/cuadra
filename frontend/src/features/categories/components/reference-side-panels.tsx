'use client';

import { ArrowRight, Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TableActionTooltip } from '@/components/ui/table-action-tooltip';
import { initials } from '@/features/reference-crud/lib/initials';
import type { Brand } from '@/features/brands/models/brand.model';
import type { Tax } from '@/features/taxes/models/tax.model';
import { useI18n } from '@/i18n';

interface ReferenceSidePanelsProps {
  brands: Brand[];
  taxes: Tax[];
  canEditBrands: boolean;
  onCreateBrand: () => void;
  onEditBrand: (brand: Brand) => void;
  onViewBrands: () => void;
  onViewTaxes: () => void;
}

export function ReferenceSidePanels({
  brands,
  taxes,
  canEditBrands,
  onCreateBrand,
  onEditBrand,
  onViewBrands,
  onViewTaxes,
}: ReferenceSidePanelsProps) {
  const { t, tp } = useI18n();
  const previewBrands = brands.filter((brand) => brand.available).slice(0, 6);

  return (
    <div className="flex flex-col gap-3.5">
      <div className="rounded-xl border border-border bg-card px-4 py-3.5">
        <div className="mb-1 flex items-center justify-between">
          <h3 className="font-heading text-sm font-bold">{t('brands.title')}</h3>
          {canEditBrands && (
            <Button variant="outline" size="sm" className="h-[26px] rounded-[7px] px-2 text-[11.5px]" onClick={onCreateBrand}>
              <Plus className="h-3 w-3" />
              {t('common.new')}
            </Button>
          )}
        </div>
        <div className="mb-1 text-xs text-muted-foreground">
          {tp('brands.registered', { count: String(brands.filter((b) => b.available).length) })}
        </div>
        {previewBrands.length === 0 ? (
          <p className="py-3 text-xs text-muted-foreground">{t('brands.empty')}</p>
        ) : (
          previewBrands.map((brand) => (
            <div key={brand.id} className="flex items-center gap-2.5 border-b border-[#232b34] py-2 text-[12.5px] last:border-b-0">
              <div className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-lg border border-[#323d49] bg-elevated text-[10px] font-bold text-[#c9d4de]">
                {initials(brand.name)}
              </div>
              <span className="min-w-0 flex-1 truncate font-medium">{brand.name}</span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {tp('brands.productCount', { count: String(brand.productCount ?? 0) })}
              </span>
              {canEditBrands && (
                <TableActionTooltip label={t('common.edit')}>
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground"
                    onClick={() => onEditBrand(brand)}
                    aria-label={t('common.edit')}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </TableActionTooltip>
              )}
            </div>
          ))
        )}
        <button
          type="button"
          onClick={onViewBrands}
          className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-primary"
        >
          {t('brands.viewAll')}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="rounded-xl border border-border bg-card px-4 py-3.5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-heading text-sm font-bold">{t('taxes.title')}</h3>
          <button type="button" onClick={onViewTaxes} className="text-xs font-semibold text-primary">
            {t('taxes.viewAll')}
          </button>
        </div>
        {taxes.length === 0 ? (
          <p className="py-2 text-xs text-muted-foreground">{t('taxes.empty')}</p>
        ) : (
          taxes.slice(0, 6).map((tax) => (
            <div key={tax.id} className="flex items-center gap-2.5 border-b border-[#232b34] py-2 text-[12.5px] last:border-b-0">
              <span className="min-w-0 flex-1 truncate font-medium">{tax.name}</span>
              <span
                className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold tabular-nums ${
                  tax.percentage > 0 ? 'bg-primary/12 text-primary' : 'bg-elevated text-muted-foreground'
                }`}
              >
                {tax.percentage}%
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
