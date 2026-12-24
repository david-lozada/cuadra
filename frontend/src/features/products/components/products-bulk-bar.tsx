'use client';

import { Download, Percent, Printer, Tag, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';

interface ProductsBulkBarProps {
  selectedCount: number;
  totalCount: number;
  mixed: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onToggleAll: () => void;
  onChangeCategory: () => void;
  onAdjustMargin: () => void;
  onExport: () => void;
  onPrintLabels: () => void;
  onDelete: () => void;
  onClear: () => void;
}

export function ProductsBulkBar({
  selectedCount,
  totalCount,
  mixed,
  canEdit,
  canDelete,
  onToggleAll,
  onChangeCategory,
  onAdjustMargin,
  onExport,
  onPrintLabels,
  onDelete,
  onClear,
}: ProductsBulkBarProps) {
  const { t, tp } = useI18n();

  return (
    <div className="flex min-h-[34px] flex-wrap items-center gap-2 rounded-[9px] border border-primary/40 bg-primary/10 px-1.5 py-1 pl-3">
      <button
        type="button"
        role="checkbox"
        aria-checked={mixed ? 'mixed' : true}
        aria-label={t('products.selectAll')}
        onClick={onToggleAll}
        className="inline-block h-[15px] w-[15px] rounded-[4px] border-[1.5px] border-primary bg-primary"
      />
      <b className="text-[13px]">
        {selectedCount === 1 ? t('products.selectedCountOne') : tp('products.selectedCount', { count: String(selectedCount) })}
      </b>
      <span className="text-xs text-muted-foreground">{tp('products.selectedOf', { total: String(totalCount) })}</span>
      <span className="mx-1 h-[18px] w-px bg-primary/30" />
      {canEdit && (
        <>
          <Button variant="outline" size="sm" className="h-[26px] rounded-[7px] px-2 text-[11.5px]" onClick={onChangeCategory}>
            <Tag className="h-3 w-3" />
            {t('products.bulk.category')}
          </Button>
          <Button variant="outline" size="sm" className="h-[26px] rounded-[7px] px-2 text-[11.5px]" onClick={onAdjustMargin}>
            <Percent className="h-3 w-3" />
            {t('products.bulk.margin')}
          </Button>
        </>
      )}
      <Button variant="outline" size="sm" className="h-[26px] rounded-[7px] px-2 text-[11.5px]" onClick={onPrintLabels}>
        <Printer className="h-3 w-3" />
        {t('products.labels.printMany')}
      </Button>
      <Button variant="outline" size="sm" className="h-[26px] rounded-[7px] px-2 text-[11.5px]" onClick={onExport}>
        <Download className="h-3 w-3" />
        {t('products.export')}
      </Button>
      {canDelete && (
        <Button variant="destructive" size="sm" className="h-[26px] rounded-[7px] px-2 text-[11.5px]" onClick={onDelete}>
          <Trash2 className="h-3 w-3" />
          {t('common.delete')}
        </Button>
      )}
      <button
        type="button"
        className="ml-auto grid h-7 w-7 place-items-center text-muted-foreground"
        onClick={onClear}
        aria-label={t('products.clearSelection')}
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
