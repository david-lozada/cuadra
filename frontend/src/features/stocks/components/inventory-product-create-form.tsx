'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/i18n';

export interface InventoryProductDraft {
  code: string;
  name: string;
  price: number;
  baseCost: number;
  margin: number;
}

interface InventoryProductCreateFormProps {
  value: InventoryProductDraft;
  saving: boolean;
  onChange: (value: InventoryProductDraft) => void;
  onSave: () => void;
}

export function InventoryProductCreateForm({ value, saving, onChange, onSave }: InventoryProductCreateFormProps) {
  const { t } = useI18n();

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>{t('products.field.code')}</Label>
        <Input className="font-mono" value={value.code} onChange={(e) => onChange({ ...value, code: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label>{t('products.field.name')}</Label>
        <Input value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label>{t('products.field.baseCost')}</Label>
        <Input
          type="number"
          min={0}
          step="0.01"
          value={value.baseCost}
          onChange={(e) => onChange({ ...value, baseCost: Number(e.target.value) || 0 })}
        />
      </div>
      <div className="space-y-2">
        <Label>{t('products.field.margin')}</Label>
        <Input
          type="number"
          min={0}
          step="0.1"
          value={value.margin}
          onChange={(e) => onChange({ ...value, margin: Number(e.target.value) || 0 })}
        />
      </div>
      <div className="space-y-2">
        <Label>{t('products.field.pvpVes')}</Label>
        <Input
          type="number"
          min={0}
          step="0.01"
          value={value.price}
          onChange={(e) => onChange({ ...value, price: Number(e.target.value) || 0 })}
        />
      </div>
      <Button onClick={onSave} disabled={saving} className="w-full">
        {saving ? t('common.saving') : t('common.save')}
      </Button>
    </div>
  );
}
