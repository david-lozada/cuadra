'use client';

import { Plus, Tags } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DangerZone } from '@/features/reference-crud/components/danger-zone';
import { Field } from '@/features/reference-crud/components/field';
import { ReferenceModal } from '@/features/reference-crud/components/reference-modal';
import { SwitchRow } from '@/features/reference-crud/components/switch-row';
import type { Category } from '@/features/categories/models/category.model';
import { useI18n } from '@/i18n';

export interface CategoryFormState {
  name: string;
  description: string;
  idParent: string;
  available: boolean;
}

interface CategoryFormModalProps {
  open: boolean;
  selected: Category | null;
  form: CategoryFormState;
  parents: Category[];
  subcategories: Category[];
  productCount: number;
  error: string;
  saving: boolean;
  canDelete: boolean;
  onChange: (form: CategoryFormState) => void;
  onClose: () => void;
  onSave: () => void;
  onDelete: () => void;
  onAddChild: () => void;
}

export function CategoryFormModal({
  open,
  selected,
  form,
  parents,
  subcategories,
  productCount,
  error,
  saving,
  canDelete,
  onChange,
  onClose,
  onSave,
  onDelete,
  onAddChild,
}: CategoryFormModalProps) {
  const { t, tp } = useI18n();
  const isEdit = Boolean(selected);
  const childCount = subcategories.length;
  const subtitle = selected
    ? tp('categories.editSubtitle', {
        name: selected.name,
        products: String(productCount),
        children: String(childCount),
      })
    : t('categories.createSubtitle');

  const dangerDescription =
    productCount > 0 || childCount > 0
      ? tp('categories.deleteImpact', {
          products: String(productCount),
          children: String(childCount),
        })
      : t('categories.deleteSafe');

  return (
    <ReferenceModal
      open={open}
      title={isEdit ? t('categories.edit') : t('categories.new')}
      subtitle={subtitle}
      icon={<Tags className="h-[18px] w-[18px]" />}
      error={error}
      saving={saving}
      saveLabel={isEdit ? t('categories.saveChanges') : t('common.save')}
      cancelLabel={t('common.cancel')}
      hint={t('referenceCrud.modalHint')}
      onClose={onClose}
      onSave={onSave}
    >
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1.2fr_1fr]">
        <Field label={t('categories.field.name')} htmlFor="category-name">
          <Input
            id="category-name"
            autoFocus
            className="h-9 rounded-lg bg-background"
            value={form.name}
            onChange={(e) => onChange({ ...form, name: e.target.value })}
          />
        </Field>
        <Field label={t('categories.field.parent')} hint={t('common.optional')}>
          <Select
            value={form.idParent || 'none'}
            onValueChange={(value) => onChange({ ...form, idParent: value === 'none' ? '' : value })}
          >
            <SelectTrigger className="h-9 w-full rounded-lg border border-border bg-background">
              <SelectValue placeholder={t('categories.parentNone')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{t('categories.parentNone')}</SelectItem>
              {parents.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field label={t('categories.field.description')} hint={t('common.optional')} htmlFor="category-description">
        <textarea
          id="category-description"
          className="min-h-[72px] w-full rounded-lg border border-border bg-background px-3 py-2 text-[12.5px] text-foreground outline-none focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15"
          value={form.description}
          onChange={(e) => onChange({ ...form, description: e.target.value })}
        />
      </Field>
      {isEdit && !form.idParent && (
        <Field label={t('categories.subcategories')}>
          <div className="flex flex-wrap gap-1.5">
            {subcategories.map((child) => (
              <span
                key={child.id}
                className="inline-flex h-[26px] items-center rounded-md border border-border bg-[#232b34] px-2 text-[11.5px] font-medium text-[#c9d4de]"
              >
                {child.name}
                {typeof child.productCount === 'number' ? ` · ${child.productCount}` : ''}
              </span>
            ))}
            <button
              type="button"
              onClick={onAddChild}
              className="inline-flex h-[26px] items-center gap-1 rounded-md border border-dashed border-border px-2 text-[11.5px] font-medium text-primary"
            >
              <Plus className="h-3 w-3" />
              {t('categories.addChild')}
            </button>
          </div>
        </Field>
      )}
      {isEdit && (
        <SwitchRow
          title={t('categories.active')}
          description={t('categories.activeHint')}
          checked={form.available}
          onCheckedChange={(available) => onChange({ ...form, available })}
        />
      )}
      {isEdit && canDelete && (
        <DangerZone
          title={t('categories.delete')}
          description={dangerDescription}
          actionLabel={t('categories.deleteAction')}
          onDelete={onDelete}
        />
      )}
    </ReferenceModal>
  );
}
