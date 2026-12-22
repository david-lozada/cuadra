'use client';

import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { ProductDraft } from '@/features/products/lib/product-draft';
import { useI18n } from '@/i18n';
import type { ReactNode } from 'react';

interface ProductDrawerGeneralFieldsProps {
  draft: ProductDraft;
  canEdit: boolean;
  categories: { id: string; name: string }[];
  brands: { id: string; name: string }[];
  taxes: { id: string; name: string; percentage: number }[];
  canCreateBrand?: boolean;
  showNewBrand: boolean;
  newBrandName: string;
  onDraft: (draft: ProductDraft) => void;
  onShowNewBrand: (show: boolean) => void;
  onNewBrandName: (value: string) => void;
  onCreateBrand: () => void;
}

export function ProductDrawerGeneralFields({
  draft,
  canEdit,
  categories,
  brands,
  taxes,
  canCreateBrand = true,
  showNewBrand,
  newBrandName,
  onDraft,
  onShowNewBrand,
  onNewBrandName,
  onCreateBrand,
}: ProductDrawerGeneralFieldsProps) {
  const { t } = useI18n();

  return (
    <>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[170px_1fr]">
        <Field label={t('products.field.codeBarcode')}>
          <Input
            className="font-mono"
            name="code"
            value={draft.code}
            disabled={!canEdit}
            onChange={(e) => onDraft({ ...draft, code: e.target.value })}
            required
          />
        </Field>
        <Field label={t('products.field.name')}>
          <Input
            name="name"
            value={draft.name}
            disabled={!canEdit}
            onChange={(e) => onDraft({ ...draft, name: e.target.value })}
            required
            autoFocus
          />
        </Field>
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <Field label={t('products.field.category')}>
          <Select
            value={draft.idCategory || '__none__'}
            disabled={!canEdit}
            onValueChange={(v) => onDraft({ ...draft, idCategory: v === '__none__' ? '' : v })}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder={t('common.none')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">{t('common.none')}</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label={t('products.field.brand')}>
          {showNewBrand ? (
            <div className="flex items-center gap-1.5">
              <Input
                value={newBrandName}
                onChange={(e) => onNewBrandName(e.target.value)}
                placeholder={t('products.brandPlaceholder')}
                autoFocus
              />
              <Button type="button" size="sm" disabled={!newBrandName.trim()} onClick={onCreateBrand}>
                {t('common.save')}
              </Button>
            </div>
          ) : (
            <Select
              value={draft.idBrand || '__none__'}
              disabled={!canEdit}
              onValueChange={(v) => {
                if (v === '__new__') {
                  onShowNewBrand(true);
                  return;
                }
                onDraft({ ...draft, idBrand: v === '__none__' ? '' : v });
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t('common.none')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">{t('common.none')}</SelectItem>
                {brands.map((brand) => (
                  <SelectItem key={brand.id} value={brand.id}>
                    {brand.name}
                  </SelectItem>
                ))}
                {canCreateBrand && (
                  <SelectItem value="__new__" className="font-medium text-primary">
                    <Plus className="mr-1 inline h-3 w-3" />
                    {t('products.addBrand')}
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          )}
        </Field>
        <Field label={t('products.field.tax')}>
          <Select
            value={draft.idTax || '__none__'}
            disabled={!canEdit}
            onValueChange={(v) => onDraft({ ...draft, idTax: v === '__none__' ? '' : v })}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder={t('common.none')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">{t('common.none')}</SelectItem>
              {taxes.map((tax) => (
                <SelectItem key={tax.id} value={tax.id}>
                  {tax.name} ({tax.percentage}%)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field label={t('products.field.observation')}>
        <Input
          name="observation"
          value={draft.observation}
          disabled={!canEdit}
          onChange={(e) => onDraft({ ...draft, observation: e.target.value })}
        />
      </Field>
      <Field label={t('products.field.image')}>
        <Input
          name="image"
          value={draft.image}
          disabled={!canEdit}
          onChange={(e) => onDraft({ ...draft, image: e.target.value })}
        />
      </Field>
      <div className="flex items-center justify-between gap-3 rounded-[9px] border border-border bg-background px-3 py-2.5">
        <div>
          <div className="text-[12.5px] font-semibold">{t('products.availableForSale')}</div>
          <div className="mt-0.5 text-[11.5px] text-muted-foreground">{t('products.availableHint')}</div>
        </div>
        <Switch
          checked={draft.available}
          disabled={!canEdit}
          onCheckedChange={(available) => onDraft({ ...draft, available })}
        />
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11.5px] font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
