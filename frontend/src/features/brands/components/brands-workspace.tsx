'use client';

import { useMemo, useState } from 'react';
import { Bookmark } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FilterChip } from '@/features/reference-crud/components/filter-chip';
import { RowActions } from '@/features/reference-crud/components/row-actions';
import { SearchField } from '@/features/reference-crud/components/search-field';
import { StatusTag } from '@/features/reference-crud/components/status-tag';
import { TableFooter } from '@/features/reference-crud/components/table-footer';
import { initials } from '@/features/reference-crud/lib/initials';
import { BrandFormModal, type BrandFormState } from '@/features/brands/components/brand-form-modal';
import { useBrands } from '@/features/brands/hooks/use-brands';
import { TableKeyboardRoot } from '@/components/ui/table-keyboard-root';
import type { Brand } from '@/features/brands/models/brand.model';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel } from '@/lib/auth/roles';
import { usePlanLevel } from '@/hooks/use-plan-level';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';

const PAGE_SIZE = 12;
const EMPTY_FORM: BrandFormState = { name: '', description: '', available: true };

interface BrandsWorkspaceProps {
  autoCreate?: boolean;
  autoEdit?: Brand | null;
  onEditConsumed?: () => void;
}

export function BrandsWorkspace({
  autoCreate = false,
  autoEdit = null,
  onEditConsumed,
}: BrandsWorkspaceProps) {
  const { items: brands, isLoading, create, update, remove } = useBrands(true);
  const { t, tp } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canWriteByPlan = usePlanLevel('negocio');
  const canEdit = hasMinLevel(effectiveRoleSlug, 60) && canWriteByPlan;
  const canDelete = hasMinLevel(effectiveRoleSlug, 80) && canWriteByPlan;
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'inactive'>('all');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(autoCreate || Boolean(autoEdit));
  const [selected, setSelected] = useState<Brand | null>(autoEdit);
  const [form, setForm] = useState<BrandFormState>(
    autoEdit
      ? {
          name: autoEdit.name,
          description: autoEdit.description ?? '',
          available: autoEdit.available,
        }
      : EMPTY_FORM,
  );
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Brand | null>(null);

  const openEdit = (brand: Brand) => {
    setSelected(brand);
    setForm({
      name: brand.name,
      description: brand.description ?? '',
      available: brand.available,
    });
    setError('');
    setFormOpen(true);
  };

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return brands.filter((brand) => {
      if (filter === 'inactive' && brand.available) return false;
      if (!needle) return true;
      return `${brand.name} ${brand.description ?? ''}`.toLowerCase().includes(needle);
    });
  }, [brands, filter, search]);

  const counts = {
    all: brands.length,
    inactive: brands.filter((brand) => !brand.available).length,
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleSave = () => {
    if (!form.name.trim()) {
      setError(t('brands.error.save'));
      return;
    }
    setError('');
    if (selected) {
      update.mutate(
        {
          id: selected.id,
          data: {
            name: form.name.trim(),
            description: form.description.trim() || null,
            available: form.available,
          },
        },
        {
          onSuccess: () => {
            sileo.success({ description: t('brands.updated') });
            setFormOpen(false);
            onEditConsumed?.();
          },
          onError: (err) => setError(userFacingApiError(err, t('brands.error.save'))),
        },
      );
      return;
    }
    create.mutate(
      { name: form.name.trim(), description: form.description.trim() || undefined },
      {
        onSuccess: () => {
          sileo.success({ description: t('brands.created') });
          setFormOpen(false);
        },
        onError: (err) => setError(userFacingApiError(err, t('brands.error.save'))),
      },
    );
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    remove.mutate(deleteTarget.id, {
      onSuccess: () => {
        sileo.success({ description: t('brands.deleted') });
        setDeleteTarget(null);
        setFormOpen(false);
        onEditConsumed?.();
      },
      onError: (err) => setError(userFacingApiError(err, t('brands.error.delete'))),
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <SearchField
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder={t('brands.search')}
        />
        <FilterChip
          active={filter === 'all'}
          label={t('referenceCrud.all')}
          count={counts.all}
          onClick={() => {
            setFilter('all');
            setPage(1);
          }}
        />
        <FilterChip
          active={filter === 'inactive'}
          label={t('categories.filterInactive')}
          count={counts.inactive}
          onClick={() => {
            setFilter('inactive');
            setPage(1);
          }}
        />
      </div>

      {isLoading ? (
        <div className="space-y-2 rounded-xl border border-border bg-card p-4" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-card">
          <EmptyState icon={Bookmark} title={t('brands.empty')} />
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
            <table className="w-full border-collapse" aria-label={t('brands.tableLabel')}>
              <thead>
                <tr className="bg-[#181d23] text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-2.5 py-2.5">{t('brands.field.name')}</th>
                  <th className="px-2.5 py-2.5">{t('brands.field.description')}</th>
                  <th className="px-2.5 py-2.5 text-right">{t('categories.field.products')}</th>
                  <th className="px-2.5 py-2.5">{t('categories.field.status')}</th>
                  <th className="w-24 px-2.5 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {pageRows.map((brand) => (
                  <tr key={brand.id} className="border-b border-[#232b34] last:border-b-0 hover:bg-elevated/40">
                    <td className="h-11 px-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="grid h-7 w-7 place-items-center rounded-lg border border-[#323d49] bg-elevated text-[10px] font-bold">
                          {initials(brand.name)}
                        </div>
                        <span className={`text-[12.5px] font-semibold ${brand.available ? '' : 'text-[#8b98a5]'}`}>
                          {brand.name}
                        </span>
                      </div>
                    </td>
                    <td className="h-11 max-w-[280px] truncate px-2.5 text-[12.5px] text-[#a9b6c2]">
                      {brand.description || '—'}
                    </td>
                    <td className="h-11 px-2.5 text-right text-[12.5px] tabular-nums">{brand.productCount ?? 0}</td>
                    <td className="h-11 px-2.5">
                      <StatusTag
                        active={brand.available}
                        activeLabel={t('categories.statusActive')}
                        inactiveLabel={t('categories.statusInactive')}
                      />
                    </td>
                    <td className="h-11 px-2.5">
                      <RowActions
                        editLabel={t('common.edit')}
                        deleteLabel={t('common.delete')}
                        moreLabel={t('common.more')}
                        onEdit={canEdit ? () => openEdit(brand) : undefined}
                        onDelete={canDelete ? () => setDeleteTarget(brand) : undefined}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TableFooter
            label={tp('brands.showing', { shown: String(pageRows.length), total: String(filtered.length) })}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </TableKeyboardRoot>
      )}

      <BrandFormModal
        open={formOpen}
        selected={selected}
        form={form}
        error={error}
        saving={create.isPending || update.isPending}
        canDelete={canDelete}
        onChange={setForm}
        onClose={() => {
          setFormOpen(false);
          onEditConsumed?.();
        }}
        onSave={handleSave}
        onDelete={() => selected && setDeleteTarget(selected)}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('brands.delete')}
        message={tp('brands.deleteConfirm', { name: deleteTarget?.name ?? '' })}
        confirmLabel={t('common.delete')}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={remove.isPending}
      />
    </div>
  );
}
