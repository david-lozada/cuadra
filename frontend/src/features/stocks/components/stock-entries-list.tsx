'use client';

import { Button } from '@/components/ui/button';
import type { Stock } from '@/features/stocks/models/stock.model';
import { useI18n } from '@/i18n';

interface StockEntriesListProps {
  stocks: Stock[];
  canDelete: boolean;
  onEdit: (stock: Stock) => void;
  onDelete: (stock: Stock) => void;
}

export function StockEntriesList({ stocks, canDelete, onEdit, onDelete }: StockEntriesListProps) {
  const { t } = useI18n();
  if (stocks.length === 0) return null;

  return (
    <details className="rounded-xl border border-border bg-card p-3">
      <summary className="cursor-pointer text-sm font-medium">{t('stocks.entries')}</summary>
      <div className="mt-3 space-y-2">
        {stocks.map((stock) => (
          <div key={stock.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm">
            <span>
              {stock.product ? `${stock.product.code} - ${stock.product.name}` : stock.idProduct}
              <span className="ml-2 tabular-nums text-muted-foreground">{stock.existence}</span>
            </span>
            <div className="flex gap-1">
              <Button variant="outline" size="sm" onClick={() => onEdit(stock)}>
                {t('common.edit')}
              </Button>
              {canDelete && (
                <Button variant="outline" size="sm" onClick={() => onDelete(stock)}>
                  {t('common.delete')}
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}
