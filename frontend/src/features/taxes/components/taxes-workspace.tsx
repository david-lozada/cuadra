'use client';

import { useMemo, useState } from 'react';
import { Percent, Plus, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { RoleGuard } from '@/components/ui/role-guard';
import { FilterChip } from '@/features/reference-crud/components/filter-chip';
import { RowActions } from '@/features/reference-crud/components/row-actions';
import { SearchField } from '@/features/reference-crud/components/search-field';
import { SummaryStrip } from '@/features/reference-crud/components/summary-strip';
import { TableFooter } from '@/features/reference-crud/components/table-footer';
import { TaxFormModal, type TaxFormState } from '@/features/taxes/components/tax-form-modal';
import { TableKeyboardRoot } from '@/components/ui/table-keyboard-root';
import { useTaxes } from '@/features/taxes/hooks/use-taxes';
import type { Tax } from '@/features/taxes/models/tax.model';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel } from '@/lib/auth/roles';
import { usePlanLevel } from '@/hooks/use-plan-level';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';

const PAGE_SIZE = 12;
const EMPTY_FORM: TaxFormState = { name: '', percentage: '0', formula: '' };

interface TaxesWorkspaceProps {
  showHeader?: boolean;
}

export function TaxesWorkspace({ showHeader = true }: TaxesWorkspaceProps) {
  const { items: taxes, isLoading, create, update, remove } = useTaxes();
  const { t, tp } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canWriteByPlan = usePlanLevel('negocio');
  const canEdit = hasMinLevel(effectiveRoleSlug, 60) && canWriteByPlan;
  const canDelete = hasMinLevel(effectiveRoleSlug, 80) && canWriteByPlan;
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'taxed' | 'exempt'>('all');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Tax | null>(null);
  const [form, setForm] = useState<TaxFormState>(EMPTY_FORM);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Tax | null>(null);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return taxes.filter((tax) => {
      if (filter === 'taxed' && tax.percentage <= 0) return false;
      if (filter === 'exempt' && tax.percentage > 0) return false;
      if (!needle) return true;
      return `${tax.name} ${tax.formula ?? ''} ${tax.percentage}`.toLowerCase().includes(needle);
    });
  }, [taxes, filter, search]);

  const taxedCount = taxes.filter((tax) => tax.percentage > 0).length;
  const exemptCount = taxes.filter((tax) => tax.percentage <= 0).length;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openCreate = () => {
    setSelected(null);
    setForm(EMPTY_FORM);
    setError('');
    setFormOpen(true);
  };

  const openEdit = (tax: Tax) => {
    setSelected(tax);
    setForm({
      name: tax.name,
      percentage: String(tax.percentage),
      formula: tax.formula ?? '',
    });
    setError('');
    setFormOpen(true);
  };

  const handleSave = () => {
    const percentage = Number(form.percentage);
    if (!form.name.trim() || Number.isNaN(percentage)) {
      setError(t('taxes.error.save'));
      return;
    }
    setError('');
    const payload = {
      name: form.name.trim(),
      percentage,
      formula: form.formula.trim() || null,
    };
    if (selected) {
      update.mutate(
        { id: selected.id, data: payload },
        {
          onSuccess: () => {
            sileo.success({ description: t('taxes.updated') });
            setFormOpen(false);
          },
          onError: (err) => setError(userFacingApiError(err, t('taxes.error.save'))),
        },
      );
      return;
    }
    create.mutate(payload, {
      onSuccess: () => {
        sileo.success({ description: t('taxes.created') });
        setFormOpen(false);
      },
      onError: (err) => setError(userFacingApiError(err, t('taxes.error.save'))),
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    remove.mutate(deleteTarget.id, {
      onSuccess: () => {
        sileo.success({ description: t('taxes.deleted') });
        setDeleteTarget(null);
        setFormOpen(false);
      },
      onError: (err) => setError(userFacingApiError(err, t('taxes.error.delete'))),
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {showHeader && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <p className="text-[12.5px] text-muted-foreground">{t('taxes.subtitle')}</p>
          {canWriteByPlan && (
            <RoleGuard minLevel={60}>
              <Button className="h-8 rounded-lg" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" />
                {t('taxes.new')}
              </Button>
            </RoleGuard>
          )}
        </div>
      )}
      <SummaryStrip
        items={[
          { label: t('taxes.kpi.total'), value: String(taxes.length), icon: <Receipt className="h-4 w-4" /> },
          { label: t('taxes.kpi.taxed'), value: String(taxedCount), icon: <Percent className="h-4 w-4" /> },
          { label: t('taxes.kpi.exempt'), value: String(exemptCount), icon: <Percent className="h-4 w-4" /> },
        ]}
      />
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <SearchField
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder={t('taxes.search')}
        />
        <FilterChip active={filter === 'all'} label={t('referenceCrud.all')} count={taxes.length} onClick={() => { setFilter('all'); setPage(1); }} />
        <FilterChip active={filter === 'taxed'} label={t('taxes.filterTaxed')} count={taxedCount} onClick={() => { setFilter('taxed'); setPage(1); }} />
        <FilterChip active={filter === 'exempt'} label={t('taxes.filterExempt')} count={exemptCount} onClick={() => { setFilter('exempt'); setPage(1); }} />
        {!showHeader && canWriteByPlan && (
          <RoleGuard minLevel={60}>
            <Button className="ml-auto h-8 rounded-lg" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              {t('taxes.new')}
            </Button>
          </RoleGuard>
        )}
      </div>
      {isLoading ? (
        <div className="space-y-2 rounded-xl border border-border bg-card p-4" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-card">
          <EmptyState icon={Receipt} title={t('taxes.empty')} />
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
            <table className="w-full border-collapse" aria-label={t('taxes.tableLabel')}>
              <thead>
                <tr className="bg-[#181d23] text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-2.5 py-2.5">{t('taxes.field.name')}</th>
                  <th className="px-2.5 py-2.5 text-right">{t('taxes.field.percentage')}</th>
                  <th className="px-2.5 py-2.5">{t('taxes.field.formula')}</th>
                  <th className="w-24 px-2.5 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {pageRows.map((tax) => (
                  <tr key={tax.id} className="border-b border-[#232b34] last:border-b-0 hover:bg-elevated/40">
                    <td className="h-11 px-2.5 text-[12.5px] font-semibold">{tax.name}</td>
                    <td className="h-11 px-2.5 text-right">
                      <span
                        className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold tabular-nums ${
                          tax.percentage > 0 ? 'bg-primary/12 text-primary' : 'bg-elevated text-muted-foreground'
                        }`}
                      >
                        {tax.percentage}%
                      </span>
                    </td>
                    <td className="h-11 px-2.5 font-mono text-[11.5px] text-muted-foreground">{tax.formula || '—'}</td>
                    <td className="h-11 px-2.5">
                      <RowActions
                        editLabel={t('common.edit')}
                        deleteLabel={t('common.delete')}
                        moreLabel={t('common.more')}
                        onEdit={canEdit ? () => openEdit(tax) : undefined}
                        onDelete={canDelete ? () => setDeleteTarget(tax) : undefined}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TableFooter
            label={tp('taxes.showing', { shown: String(pageRows.length), total: String(filtered.length) })}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </TableKeyboardRoot>
      )}
      <TaxFormModal
        open={formOpen}
        selected={selected}
        form={form}
        error={error}
        saving={create.isPending || update.isPending}
        canDelete={canDelete}
        onChange={setForm}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
        onDelete={() => selected && setDeleteTarget(selected)}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('taxes.delete')}
        message={tp('taxes.deleteConfirm', { name: deleteTarget?.name ?? '' })}
        confirmLabel={t('common.delete')}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={remove.isPending}
      />
    </div>
  );
}
