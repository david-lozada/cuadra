'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { SearchableSelect } from '@/components/ui/searchable-select';
import type { CreateStockRequest, Stock } from '@/features/stocks/models/stock.model';
import { useI18n } from '@/i18n';
import apiClient from '@/lib/api/api-client';

interface StockEntryFormProps {
  formData: CreateStockRequest & { available?: boolean };
  selectedStock: Stock | null;
  saving: boolean;
  canAssignBatch?: boolean;
  onChange: (data: CreateStockRequest & { available?: boolean }) => void;
  onSave: () => void;
}

export function StockEntryForm({
  formData,
  selectedStock,
  saving,
  canAssignBatch = true,
  onChange,
  onSave,
}: StockEntryFormProps) {
  const { t } = useI18n();

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>{t('stocks.field.product')}</Label>
        <SearchableSelect
          value={formData.idProduct || undefined}
          onChange={(v) => onChange({ ...formData, idProduct: v ?? '' })}
          placeholder={t('common.selectProduct')}
          emptyText={t('common.noResults')}
          selectedLabel={selectedStock?.product ? `${selectedStock.product.code} - ${selectedStock.product.name}` : undefined}
          searchFn={(term) => apiClient.get('/products', { params: { search: term, limit: 10 } }).then((r) => r.data.data)}
          renderItem={(p: { id: string; code: string; name: string }) => `${p.code} - ${p.name}`}
          getKey={(p: { id: string }) => p.id}
        />
      </div>
      <div className="space-y-2">
        <Label>{t('stocks.field.supplier')}</Label>
        <SearchableSelect
          value={formData.idSupplier}
          onChange={(v) => onChange({ ...formData, idSupplier: v })}
          placeholder={t('common.none')}
          emptyText={t('common.noResults')}
          allowClear
          selectedLabel={selectedStock?.supplier?.companyName}
          searchFn={(term) => apiClient.get('/suppliers', { params: { search: term, limit: 10 } }).then((r) => r.data.data)}
          renderItem={(s: { id: string; companyName: string }) => s.companyName}
          getKey={(s: { id: string }) => s.id}
        />
      </div>
      {canAssignBatch && (
        <div className="space-y-2">
          <Label>{t('stocks.field.batch')}</Label>
          <SearchableSelect
            value={formData.idBatch}
            onChange={(v) => onChange({ ...formData, idBatch: v })}
            placeholder={t('common.none')}
            emptyText={t('common.noResults')}
            allowClear
            selectedLabel={selectedStock?.batch?.code}
            searchFn={(term) => apiClient.get('/batches', { params: { search: term, limit: 10 } }).then((r) => r.data.data)}
            renderItem={(b: { id: string; code: string }) => b.code}
            getKey={(b: { id: string }) => b.id}
          />
        </div>
      )}
      <div className="space-y-2">
        <Label>{t('stocks.field.existence')}</Label>
        <Input
          type="number"
          value={formData.existence}
          onChange={(e) => onChange({ ...formData, existence: Number(e.target.value) })}
          required
        />
      </div>
      {selectedStock && (
        <div className="flex items-center gap-2">
          <Switch checked={formData.available ?? true} onCheckedChange={(c) => onChange({ ...formData, available: c })} />
          <Label>{t('stocks.field.available')}</Label>
        </div>
      )}
      <Button data-form-submit="" onClick={onSave} disabled={saving} className="w-full">
        {saving ? t('common.saving') : t('common.save')}
      </Button>
    </div>
  );
}
