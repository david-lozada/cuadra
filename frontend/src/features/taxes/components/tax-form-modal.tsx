'use client';

import { Receipt } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { DangerZone } from '@/features/reference-crud/components/danger-zone';
import { Field } from '@/features/reference-crud/components/field';
import { ReferenceModal } from '@/features/reference-crud/components/reference-modal';
import type { Tax } from '@/features/taxes/models/tax.model';
import { useI18n } from '@/i18n';

export interface TaxFormState {
  name: string;
  percentage: string;
  formula: string;
}

interface TaxFormModalProps {
  open: boolean;
  selected: Tax | null;
  form: TaxFormState;
  error: string;
  saving: boolean;
  canDelete: boolean;
  onChange: (form: TaxFormState) => void;
  onClose: () => void;
  onSave: () => void;
  onDelete: () => void;
}

export function TaxFormModal({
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
}: TaxFormModalProps) {
  const { t, tp } = useI18n();
  const isEdit = Boolean(selected);

  return (
    <ReferenceModal
      open={open}
      title={isEdit ? t('taxes.edit') : t('taxes.new')}
      subtitle={selected ? tp('taxes.editSubtitle', { name: selected.name }) : t('taxes.createSubtitle')}
      icon={<Receipt className="h-[18px] w-[18px]" />}
      error={error}
      saving={saving}
      saveLabel={isEdit ? t('categories.saveChanges') : t('common.save')}
      cancelLabel={t('common.cancel')}
      hint={t('referenceCrud.modalHint')}
      onClose={onClose}
      onSave={onSave}
    >
      <Field label={t('taxes.field.name')} htmlFor="tax-name">
        <Input
          id="tax-name"
          autoFocus
          className="h-9 rounded-lg bg-background"
          value={form.name}
          onChange={(e) => onChange({ ...form, name: e.target.value })}
        />
      </Field>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Field label={t('taxes.field.percentage')} htmlFor="tax-percentage">
          <Input
            id="tax-percentage"
            type="number"
            className="h-9 rounded-lg bg-background"
            value={form.percentage}
            onChange={(e) => onChange({ ...form, percentage: e.target.value })}
          />
        </Field>
        <Field label={t('taxes.field.formula')} hint={t('common.optional')} htmlFor="tax-formula">
          <Input
            id="tax-formula"
            className="h-9 rounded-lg bg-background"
            value={form.formula}
            onChange={(e) => onChange({ ...form, formula: e.target.value })}
          />
        </Field>
      </div>
      {isEdit && canDelete && (
        <DangerZone
          title={t('taxes.delete')}
          description={t('taxes.deleteSafe')}
          actionLabel={t('categories.deleteAction')}
          onDelete={onDelete}
        />
      )}
    </ReferenceModal>
  );
}
