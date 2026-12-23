'use client';

import { Input } from '@/components/ui/input';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Field } from '@/features/reference-crud/components/field';
import type { BatchFormState } from '@/features/batches/lib/batch-form';
import { useI18n } from '@/i18n';
import apiClient from '@/lib/api/api-client';

interface BatchFormFieldsProps {
  form: BatchFormState;
  onChange: (next: BatchFormState) => void;
}

export function BatchFormFields({ form, onChange }: BatchFormFieldsProps) {
  const { t } = useI18n();

  return (
    <>
      <Field label={t('batches.field.code')} htmlFor="batch-code">
        <Input
          id="batch-code"
          autoFocus
          className="h-9 rounded-lg bg-background"
          value={form.code}
          onChange={(e) => onChange({ ...form, code: e.target.value })}
        />
      </Field>
      <Field label={t('batches.field.description')} hint={t('common.optional')} htmlFor="batch-description">
        <Input
          id="batch-description"
          className="h-9 rounded-lg bg-background"
          value={form.description}
          onChange={(e) => onChange({ ...form, description: e.target.value })}
        />
      </Field>
      <Field label={t('batches.field.supplier')} hint={t('common.optional')}>
        <SearchableSelect
          value={form.supplierId}
          onChange={(value) =>
            onChange({
              ...form,
              supplierId: value,
              supplierLabel: value ? form.supplierLabel : undefined,
            })
          }
          placeholder={t('batches.noSupplier')}
          emptyText={t('common.noResults')}
          allowClear
          selectedLabel={form.supplierLabel}
          searchFn={(term) =>
            apiClient.get('/suppliers', { params: { search: term, limit: 10 } }).then((r) => r.data.data)
          }
          renderItem={(s: { id: string; companyName: string }) => s.companyName}
          getKey={(s: { id: string }) => s.id}
        />
      </Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={t('batches.field.invoiceNumber')} hint={t('common.optional')} htmlFor="batch-invoice-number">
          <Input
            id="batch-invoice-number"
            className="h-9 rounded-lg bg-background"
            value={form.invoiceNumber}
            onChange={(e) => onChange({ ...form, invoiceNumber: e.target.value })}
          />
        </Field>
        <Field
          label={t('batches.field.invoiceControlNumber')}
          hint={t('common.optional')}
          htmlFor="batch-invoice-control"
        >
          <Input
            id="batch-invoice-control"
            className="h-9 rounded-lg bg-background"
            value={form.invoiceControlNumber}
            onChange={(e) => onChange({ ...form, invoiceControlNumber: e.target.value })}
          />
        </Field>
        <Field label={t('batches.field.invoiceDate')} hint={t('common.optional')} htmlFor="batch-invoice-date">
          <Input
            id="batch-invoice-date"
            type="date"
            className="h-9 rounded-lg bg-background"
            value={form.invoiceDate}
            onChange={(e) => onChange({ ...form, invoiceDate: e.target.value })}
          />
        </Field>
      </div>
    </>
  );
}
