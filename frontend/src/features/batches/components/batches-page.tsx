'use client';

import { useMemo, useState } from 'react';
import { Layers, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { RoleGuard } from '@/components/ui/role-guard';
import { DangerZone } from '@/features/reference-crud/components/danger-zone';
import { ReferenceModal } from '@/features/reference-crud/components/reference-modal';
import { RowActions } from '@/features/reference-crud/components/row-actions';
import { SearchField } from '@/features/reference-crud/components/search-field';
import { SummaryStrip } from '@/features/reference-crud/components/summary-strip';
import { TableFooter } from '@/features/reference-crud/components/table-footer';
import { TableKeyboardRoot } from '@/components/ui/table-keyboard-root';
import { BatchFormFields } from '@/features/batches/components/batch-form-fields';
import { emptyBatchForm, type BatchFormState } from '@/features/batches/lib/batch-form';
import { useBatches } from '@/features/batches/hooks/use-batches';
import { toCalendarDateInput, type Batch } from '@/features/batches/models/batch.model';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { useAuth } from '@/providers/auth-provider';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { hasMinLevel } from '@/lib/auth/roles';
import { usePlanLevel } from '@/hooks/use-plan-level';

const PAGE_SIZE = 12;

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function formFromBatch(batch: Batch): BatchFormState {
  return {
    code: batch.code,
    description: batch.description ?? '',
    supplierId: batch.supplierId ?? undefined,
    supplierLabel: batch.supplier?.companyName,
    invoiceNumber: batch.invoiceNumber ?? '',
    invoiceControlNumber: batch.invoiceControlNumber ?? '',
    invoiceDate: toCalendarDateInput(batch.invoiceDate),
  };
}

export default function BatchesPage() {
  const { items: batches, isLoading, create, update, remove } = useBatches();
  const { t, tp } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canWriteByPlan = usePlanLevel('negocio');
  const canEdit = hasMinLevel(effectiveRoleSlug, 60) && canWriteByPlan;
  const canDelete = hasMinLevel(effectiveRoleSlug, 80) && canWriteByPlan;
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Batch | null>(null);
  const [form, setForm] = useState<BatchFormState>(emptyBatchForm);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Batch | null>(null);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return batches;
    return batches.filter((batch) =>
      `${batch.code} ${batch.description ?? ''} ${batch.invoiceNumber ?? ''} ${batch.invoiceControlNumber ?? ''} ${batch.supplier?.companyName ?? ''}`
        .toLowerCase()
        .includes(needle),
    );
  }, [batches, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const withDescription = batches.filter((batch) => Boolean(batch.description)).length;

  const openCreate = () => {
    setSelected(null);
    setForm(emptyBatchForm());
    setError('');
    setFormOpen(true);
  };

  const openEdit = (batch: Batch) => {
    setSelected(batch);
    setForm(formFromBatch(batch));
    setError('');
    setFormOpen(true);
  };

  const payload = () => ({
    code: form.code.trim(),
    description: emptyToNull(form.description),
    supplierId: form.supplierId ?? null,
    invoiceNumber: emptyToNull(form.invoiceNumber),
    invoiceControlNumber: emptyToNull(form.invoiceControlNumber),
    invoiceDate: emptyToNull(form.invoiceDate),
  });

  const handleSave = () => {
    if (!form.code.trim()) {
      setError(t('batches.error.save'));
      return;
    }
    setError('');
    if (selected) {
      update.mutate(
        { id: selected.id, data: payload() },
        {
          onSuccess: () => {
            sileo.success({ description: t('batches.updated') });
            setFormOpen(false);
          },
          onError: (err) => setError(userFacingApiError(err, t('batches.error.save'))),
        },
      );
      return;
    }
    create.mutate(payload(), {
      onSuccess: () => {
        sileo.success({ description: t('batches.created') });
        setFormOpen(false);
      },
      onError: (err) => setError(userFacingApiError(err, t('batches.error.save'))),
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    remove.mutate(deleteTarget.id, {
      onSuccess: () => {
        sileo.success({ description: t('batches.deleted') });
        setDeleteTarget(null);
        setFormOpen(false);
      },
      onError: (err) => setError(userFacingApiError(err, t('batches.error.delete'))),
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-[12.5px] text-muted-foreground">{t('batches.subtitle')}</p>
        {canWriteByPlan && (
          <RoleGuard minLevel={60}>
            <Button className="h-8 rounded-lg" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              {t('batches.new')}
            </Button>
          </RoleGuard>
        )}
      </div>

      <SummaryStrip
        items={[
          { label: t('batches.kpi.total'), value: String(batches.length), icon: <Layers className="h-4 w-4" /> },
          { label: t('batches.kpi.described'), value: String(withDescription), icon: <Layers className="h-4 w-4" /> },
        ]}
      />

      <SearchField
        value={search}
        onChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        placeholder={t('batches.search')}
      />

      {isLoading ? (
        <div className="space-y-2 rounded-xl border border-border bg-card p-4" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-card">
          <EmptyState icon={Layers} title={t('batches.empty')} />
        </div>
      ) : (
        <TableKeyboardRoot
          className="overflow-hidden rounded-xl border border-border bg-card"
          onPagePrev={() => setPage(page - 1)}
          onPageNext={() => setPage(page + 1)}
          canPagePrev={page > 1}
          canPageNext={page < totalPages}
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse" aria-label={t('batches.tableLabel')}>
              <thead>
                <tr className="bg-[#181d23] text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-2.5 py-2.5">{t('batches.field.code')}</th>
                  <th className="px-2.5 py-2.5">{t('batches.field.description')}</th>
                  <th className="px-2.5 py-2.5">{t('batches.field.supplier')}</th>
                  <th className="px-2.5 py-2.5">{t('batches.field.invoice')}</th>
                  <th className="w-24 px-2.5 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {pageRows.map((batch) => (
                  <tr key={batch.id} className="border-b border-[#232b34] last:border-b-0 hover:bg-elevated/40">
                    <td className="h-11 px-2.5 font-mono text-[12.5px] font-semibold">{batch.code}</td>
                    <td className="h-11 px-2.5 text-[12.5px] text-[#a9b6c2]">{batch.description || '—'}</td>
                    <td className="h-11 px-2.5 text-[12.5px] text-[#a9b6c2]">{batch.supplier?.companyName || '—'}</td>
                    <td className="h-11 px-2.5 text-[12.5px] text-[#a9b6c2]">
                      {batch.invoiceNumber || batch.invoiceControlNumber
                        ? [batch.invoiceNumber, batch.invoiceControlNumber].filter(Boolean).join(' · ')
                        : '—'}
                    </td>
                    <td className="h-11 px-2.5">
                      <RowActions
                        editLabel={t('common.edit')}
                        deleteLabel={t('common.delete')}
                        moreLabel={t('common.more')}
                        onEdit={canEdit ? () => openEdit(batch) : undefined}
                        onDelete={canDelete ? () => setDeleteTarget(batch) : undefined}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TableFooter
            label={tp('batches.showing', { shown: String(pageRows.length), total: String(filtered.length) })}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </TableKeyboardRoot>
      )}

      <ReferenceModal
        open={formOpen}
        title={selected ? t('batches.edit') : t('batches.new')}
        subtitle={selected ? selected.code : t('batches.createSubtitle')}
        icon={<Layers className="h-[18px] w-[18px]" />}
        error={error}
        saving={create.isPending || update.isPending}
        saveLabel={selected ? t('categories.saveChanges') : t('common.save')}
        cancelLabel={t('common.cancel')}
        hint={t('referenceCrud.modalHint')}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      >
        <BatchFormFields form={form} onChange={setForm} />
        {selected && canDelete && (
          <DangerZone
            title={t('batches.delete')}
            description={t('batches.deleteSafe')}
            actionLabel={t('categories.deleteAction')}
            onDelete={() => setDeleteTarget(selected)}
          />
        )}
      </ReferenceModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('batches.delete')}
        message={tp('batches.deleteConfirm', { name: deleteTarget?.code ?? '' })}
        confirmLabel={t('common.delete')}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={remove.isPending}
      />
    </div>
  );
}
