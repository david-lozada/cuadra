'use client';

import { Bookmark } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { DangerZone } from '@/features/reference-crud/components/danger-zone';
import { Field } from '@/features/reference-crud/components/field';
import { ReferenceModal } from '@/features/reference-crud/components/reference-modal';
import { SwitchRow } from '@/features/reference-crud/components/switch-row';
import type { Brand } from '@/features/brands/models/brand.model';
import { useI18n } from '@/i18n';

export interface BrandFormState {
  name: string;
  description: string;
  available: boolean;
}

interface BrandFormModalProps {
  open: boolean;
  selected: Brand | null;
  form: BrandFormState;
  error: string;
  saving: boolean;
  canDelete: boolean;
  onChange: (form: BrandFormState) => void;
  onClose: () => void;
  onSave: () => void;
  onDelete: () => void;
}

export function BrandFormModal({
  open,
  selected,
  form,
  error,
  saving,
  canDelete,
  onChange,
  onClose,
  onSave,
  onDelete,
}: BrandFormModalProps) {
  const { t, tp } = useI18n();
  const isEdit = Boolean(selected);
  const productCount = selected?.productCount ?? 0;

  return (
    <ReferenceModal
      open={open}
      title={isEdit ? t('brands.edit') : t('brands.new')}
      subtitle={
        selected
          ? tp('brands.editSubtitle', { name: selected.name, products: String(productCount) })
          : t('brands.createSubtitle')
      }
      icon={<Bookmark className="h-[18px] w-[18px]" />}
      error={error}
      saving={saving}
      saveLabel={isEdit ? t('categories.saveChanges') : t('common.save')}
      cancelLabel={t('common.cancel')}
      hint={t('referenceCrud.modalHint')}
      onClose={onClose}
      onSave={onSave}
    >
      <Field label={t('brands.field.name')} htmlFor="brand-name">
        <Input
          id="brand-name"
          autoFocus
          className="h-9 rounded-lg bg-background"
          value={form.name}
          onChange={(e) => onChange({ ...form, name: e.target.value })}
        />
      </Field>
      <Field label={t('brands.field.description')} hint={t('common.optional')} htmlFor="brand-description">
        <textarea
          id="brand-description"
          className="min-h-[72px] w-full rounded-lg border border-border bg-background px-3 py-2 text-[12.5px] outline-none focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15"
          value={form.description}
          onChange={(e) => onChange({ ...form, description: e.target.value })}
        />
      </Field>
      {isEdit && (
        <SwitchRow
          title={t('brands.active')}
          description={t('brands.activeHint')}
          checked={form.available}
          onCheckedChange={(available) => onChange({ ...form, available })}
        />
      )}
      {isEdit && canDelete && (
        <DangerZone
          title={t('brands.delete')}
          description={
            productCount > 0
              ? tp('brands.deleteImpact', { products: String(productCount) })
              : t('brands.deleteSafe')
          }
          actionLabel={t('categories.deleteAction')}
          onDelete={onDelete}
        />
      )}
    </ReferenceModal>
  );
}
