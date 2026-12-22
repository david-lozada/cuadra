'use client';

import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronDown, Layers, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { RoleGuard } from '@/components/ui/role-guard';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FilterChip } from '@/features/reference-crud/components/filter-chip';
import { SearchField } from '@/features/reference-crud/components/search-field';
import { SegmentedTabs } from '@/features/reference-crud/components/segmented-tabs';
import { CategoriesTable } from '@/features/categories/components/categories-table';
import {
  CategoryFormModal,
  type CategoryFormState,
} from '@/features/categories/components/category-form-modal';
import { ReferenceSidePanels } from '@/features/categories/components/reference-side-panels';
import { BrandsWorkspace } from '@/features/brands/components/brands-workspace';
import { TaxesWorkspace } from '@/features/taxes/components/taxes-workspace';
import { useCategories } from '@/features/categories/hooks/use-categories';
import { useBrands } from '@/features/brands/hooks/use-brands';
import { useTaxes } from '@/features/taxes/hooks/use-taxes';
import type { Category } from '@/features/categories/models/category.model';
import type { Brand } from '@/features/brands/models/brand.model';
import {
  buildCategoryRows,
  descendantIds,
  filterCategories,
  type CategoryFilter,
  type CategoryView,
} from '@/features/categories/lib/category-tree';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel } from '@/lib/auth/roles';
import { usePlanLevel } from '@/hooks/use-plan-level';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';

type HubTab = 'categories' | 'brands' | 'taxes';

const PAGE_SIZE = 12;
const EMPTY_FORM: CategoryFormState = {
  name: '',
  description: '',
  idParent: '',
  available: true,
};

function parseTab(value: string | null): HubTab {
  if (value === 'brands' || value === 'taxes') return value;
  return 'categories';
}

export default function CategoriesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab = parseTab(searchParams.get('tab'));
  const { items: categories, isLoading, create, update, remove } = useCategories(true);
  const { items: brands } = useBrands(true);
  const { items: taxes } = useTaxes();
  const { t, tp } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canWriteByPlan = usePlanLevel('starter');
  const canEdit = hasMinLevel(effectiveRoleSlug, 60) && canWriteByPlan;
  const canDelete = hasMinLevel(effectiveRoleSlug, 100) && canWriteByPlan;

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [view, setView] = useState<CategoryView>('hierarchy');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Category | null>(null);
  const [form, setForm] = useState<CategoryFormState>(EMPTY_FORM);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [brandCreateSignal, setBrandCreateSignal] = useState(0);
  const [editBrand, setEditBrand] = useState<Brand | null>(null);

  const productTotal = categories.reduce((sum, category) => sum + (category.productCount ?? 0), 0);
  const counts = {
    all: categories.length,
    parents: categories.filter((category) => !category.idParent).length,
    children: categories.filter((category) => Boolean(category.idParent)).length,
    inactive: categories.filter((category) => !category.available).length,
  };

  const rows = useMemo(() => {
    const filtered = filterCategories(categories, filter, search);
    return buildCategoryRows(filtered, filter === 'all' ? view : 'flat');
  }, [categories, filter, search, view]);

  const selectedCategory = categories.find((category) => category.id === selected?.id) ?? selected;
  const childCategories = selected
    ? categories.filter((category) => category.idParent === selected.id)
    : [];
  const blockedParents = selected ? descendantIds(categories, selected.id) : new Set<string>();
  const parentOptions = categories.filter(
    (category) => category.id !== selected?.id && !blockedParents.has(category.id) && category.available,
  );

  const setTab = (next: HubTab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'categories') params.delete('tab');
    else params.set('tab', next);
    const query = params.toString();
    router.replace(query ? `/categories?${query}` : '/categories');
  };

  const openCreate = (parentId = '') => {
    setSelected(null);
    setForm({ ...EMPTY_FORM, idParent: parentId });
    setError('');
    setFormOpen(true);
  };

  const openEdit = (category: Category) => {
    setSelected(category);
    setSelectedId(category.id);
    setForm({
      name: category.name,
      description: category.description ?? '',
      idParent: category.idParent ?? '',
      available: category.available,
    });
    setError('');
    setFormOpen(true);
  };

  const handleSave = () => {
    if (!form.name.trim()) {
      setError(t('categories.error.save'));
      return;
    }
    setError('');
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      idParent: form.idParent || undefined,
    };
    if (selected) {
      update.mutate(
        {
          id: selected.id,
          data: { ...payload, available: form.available },
        },
        {
          onSuccess: () => {
            sileo.success({ description: t('categories.updated') });
            setFormOpen(false);
          },
          onError: (err) => setError(userFacingApiError(err, t('categories.error.save'))),
        },
      );
      return;
    }
    create.mutate(payload, {
      onSuccess: () => {
        sileo.success({ description: t('categories.created') });
        setFormOpen(false);
      },
      onError: (err) => setError(userFacingApiError(err, t('categories.error.save'))),
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    remove.mutate(deleteTarget.id, {
      onSuccess: () => {
        sileo.success({ description: t('categories.deleted') });
        setDeleteTarget(null);
        setFormOpen(false);
      },
      onError: (err) => setError(userFacingApiError(err, t('categories.error.delete'))),
    });
  };

  const createLabel =
    tab === 'brands' ? t('brands.new') : tab === 'taxes' ? t('taxes.new') : t('categories.new');

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <p className="text-[12.5px] text-muted-foreground">
          {tp('categories.subtitle', {
            categories: String(counts.all),
            products: String(productTotal),
          })}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            options={[
              { value: 'categories', label: t('categories.title') },
              { value: 'brands', label: t('brands.title') },
              { value: 'taxes', label: t('taxes.title') },
            ]}
          />
          {tab === 'categories' && canWriteByPlan && (
            <RoleGuard minLevel={60}>
              <Button className="h-8 rounded-lg" onClick={() => openCreate()}>
                <Plus className="h-3.5 w-3.5" />
                {createLabel}
              </Button>
            </RoleGuard>
          )}
          {tab === 'brands' && canWriteByPlan && (
            <RoleGuard minLevel={60}>
              <Button className="h-8 rounded-lg" onClick={() => setBrandCreateSignal((n) => n + 1)}>
                <Plus className="h-3.5 w-3.5" />
                {createLabel}
              </Button>
            </RoleGuard>
          )}
        </div>
      </div>

      {tab === 'categories' && (
        <>
          <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
            <SearchField
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder={t('categories.search')}
            />
            <div className="flex flex-wrap gap-2">
              <FilterChip active={filter === 'all'} label={t('referenceCrud.all')} count={counts.all} onClick={() => { setFilter('all'); setPage(1); }} />
              <FilterChip active={filter === 'parents'} label={t('categories.filterParents')} count={counts.parents} onClick={() => { setFilter('parents'); setPage(1); }} />
              <FilterChip active={filter === 'children'} label={t('categories.filterChildren')} count={counts.children} onClick={() => { setFilter('children'); setPage(1); }} />
              <FilterChip active={filter === 'inactive'} label={t('categories.filterInactive')} count={counts.inactive} onClick={() => { setFilter('inactive'); setPage(1); }} />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-[30px] rounded-lg xl:ml-auto">
                  <Layers className="h-3.5 w-3.5" />
                  {view === 'hierarchy' ? t('categories.viewHierarchy') : t('categories.viewFlat')}
                  <ChevronDown className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setView('hierarchy')}>{t('categories.viewHierarchy')}</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setView('flat')}>{t('categories.viewFlat')}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1fr)_300px]">
            <CategoriesTable
              rows={rows}
              loading={isLoading}
              selectedId={selectedId}
              page={page}
              pageSize={PAGE_SIZE}
              canEdit={canEdit}
              canDelete={canDelete}
              onPageChange={setPage}
              onSelect={(row) => setSelectedId(row.id)}
              onEdit={openEdit}
              onDelete={setDeleteTarget}
            />
            <ReferenceSidePanels
              brands={brands}
              taxes={taxes}
              canEditBrands={canEdit}
              onCreateBrand={() => {
                setTab('brands');
                setBrandCreateSignal((n) => n + 1);
              }}
              onEditBrand={(brand) => {
                setTab('brands');
                setEditBrand(brand);
              }}
              onViewBrands={() => setTab('brands')}
              onViewTaxes={() => setTab('taxes')}
            />
          </div>
        </>
      )}

      {tab === 'brands' && (
        <BrandsWorkspace
          key={`${brandCreateSignal}-${editBrand?.id ?? 'list'}`}
          autoCreate={brandCreateSignal > 0 && !editBrand}
          autoEdit={editBrand}
          onEditConsumed={() => setEditBrand(null)}
        />
      )}

      {tab === 'taxes' && <TaxesWorkspace showHeader={false} />}

      <CategoryFormModal
        open={formOpen}
        selected={selectedCategory}
        form={form}
        parents={parentOptions}
        subcategories={childCategories}
        productCount={selectedCategory?.productCount ?? 0}
        error={error}
        saving={create.isPending || update.isPending}
        canDelete={canDelete}
        onChange={setForm}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
        onDelete={() => selectedCategory && setDeleteTarget(selectedCategory)}
        onAddChild={() => {
          const parentId = selectedCategory?.id ?? '';
          setFormOpen(false);
          openCreate(parentId);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('categories.delete')}
        message={tp('categories.deleteConfirm', { name: deleteTarget?.name ?? '' })}
        confirmLabel={t('common.delete')}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={remove.isPending}
      />
    </div>
  );
}
