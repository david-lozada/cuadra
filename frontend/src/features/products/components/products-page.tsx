'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useProducts } from '@/features/products/hooks/use-products';
import type { Product } from '@/features/products/models/product.model';
import { productService } from '@/features/products/services/product.service';
import { ProductFormDrawer } from '@/features/products/components/product-form-drawer';
import type { ProductDraft } from '@/features/products/lib/product-draft';
import { ProductsBulkBar } from '@/features/products/components/products-bulk-bar';
import { ProductsBulkDialogs } from '@/features/products/components/products-bulk-dialogs';
import { BarcodeLabelDialog } from '@/features/products/components/barcode-label-dialog';
import { labelProductFromProduct, type LabelProduct } from '@/features/products/lib/barcode-label';
import { ProductsKpiStrip } from '@/features/products/components/products-kpi-strip';
import { ProductsTable } from '@/features/products/components/products-table';
import { ProductsToolbar } from '@/features/products/components/products-toolbar';
import { ProductImportDialog } from '@/features/products/components/product-import-dialog';
import {
  PRODUCTS_PAGE_SIZE,
  catalogKpis,
  computePvpUsd,
  computePvpVes,
  matchesProductFilters,
  productMargin,
  type ProductStatusFilter,
} from '@/features/products/lib/product-catalog';
import { exportProductsCsv } from '@/features/products/lib/export-products-csv';
import { brandService } from '@/features/brands/services/brand.service';
import { categoryService } from '@/features/categories/services/category.service';
import { taxService } from '@/features/taxes/services/tax.service';
import { supplierService } from '@/features/suppliers/services/supplier.service';
import { batchService } from '@/features/batches/services/batch.service';
import { exchangeRateService } from '@/features/exchange-rates/services/exchange-rate.service';
import { useCompanyStore } from '@/stores/company-store';
import { useI18n } from '@/i18n';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel } from '@/lib/auth/roles';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { usePlanLevel } from '@/hooks/use-plan-level';
import { sileo } from 'sileo';

export default function ProductsPage() {
  const { items: products, isLoading } = useProducts({ includeUnavailable: true });
  const queryClient = useQueryClient();
  const { t, tp } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canWriteByPlan = usePlanLevel('basico');
  const canAssignBatch = usePlanLevel('negocio');
  const canEdit = hasMinLevel(effectiveRoleSlug, 60) && canWriteByPlan;
  const canDelete = hasMinLevel(effectiveRoleSlug, 80) && canWriteByPlan;
  const companies = useCompanyStore((s) => s.companies);
  const currentCompanyId = useCompanyStore((s) => s.currentCompanyId);
  const activeCompanyName = companies.find((company) => company.id === currentCompanyId)?.name;

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [status, setStatus] = useState<ProductStatusFilter>('all');
  const [page, setPage] = useState(1);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Product | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [drawerError, setDrawerError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [marginDialogOpen, setMarginDialogOpen] = useState(false);
  const [bulkCategoryId, setBulkCategoryId] = useState('');
  const [bulkMargin, setBulkMargin] = useState('20');
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [brands, setBrands] = useState<{ id: string; name: string }[]>([]);
  const [taxes, setTaxes] = useState<{ id: string; name: string; percentage: number }[]>([]);
  const [suppliers, setSuppliers] = useState<{ id: string; name: string }[]>([]);
  const [batches, setBatches] = useState<{ id: string; code: string }[]>([]);
  const [bcvRate, setBcvRate] = useState(0);
  const [labelProducts, setLabelProducts] = useState<LabelProduct[]>([]);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    categoryService
      .getAll()
      .then((rows) => setCategories(rows.map((row) => ({ id: row.id, name: row.name }))))
      .catch(() => setCategories([]));
    brandService
      .getAll()
      .then((rows) => setBrands(rows.map((row) => ({ id: row.id, name: row.name }))))
      .catch(() => setBrands([]));
    taxService
      .getAll()
      .then((rows) => setTaxes(rows.map((row) => ({ id: row.id, name: row.name ?? '', percentage: row.percentage }))))
      .catch(() => setTaxes([]));
    supplierService
      .getAll()
      .then((rows) => setSuppliers(rows.map((row) => ({ id: row.id, name: row.companyName }))))
      .catch(() => setSuppliers([]));
    if (canAssignBatch) {
      batchService
        .getAll()
        .then((rows) => setBatches(rows.map((row) => ({ id: row.id, code: row.code }))))
        .catch(() => setBatches([]));
    } else {
      setBatches([]);
    }
    exchangeRateService
      .getLatest()
      .then((day) => {
        if (day?.rateBcvUsd) setBcvRate(day.rateBcvUsd);
      })
      .catch(() => setBcvRate(0));
  }, [canAssignBatch]);

  useEffect(() => {
    setPage(1);
  }, [search, categoryId, status]);

  const kpis = useMemo(() => catalogKpis(products), [products]);
  const filtered = useMemo(
    () => products.filter((product) => matchesProductFilters(product, search, categoryId, status)),
    [products, search, categoryId, status],
  );
  const pageRows = filtered.slice((page - 1) * PRODUCTS_PAGE_SIZE, page * PRODUCTS_PAGE_SIZE);
  const selectedRows = products.filter((product) => checkedIds.has(product.id));
  const mixed = pageRows.some((row) => checkedIds.has(row.id)) && !pageRows.every((row) => checkedIds.has(row.id));

  const invalidate = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['products'] });
  }, [queryClient]);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    setSelected(null);
    setDrawerError('');
  }, []);

  const openCreate = () => {
    setSelected(null);
    setDrawerError('');
    setDrawerOpen(true);
  };

  const openEdit = (product: Product) => {
    setSelected(product);
    setDrawerError('');
    setDrawerOpen(true);
  };

  const handleSave = async (draft: ProductDraft) => {
    setDrawerError('');
    const dollarPrice = draft.dollarPrice;
    const converted = computePvpVes(dollarPrice, bcvRate);
    if (converted == null) {
      setDrawerError(t('products.error.bcvRateRequired'));
      return;
    }
    const price = converted;
    setSaving(true);
    const payload = {
      code: draft.code.trim(),
      name: draft.name.trim(),
      price,
      dollarPrice,
      baseCost: draft.baseCost,
      margin: draft.margin,
      minStock: draft.minStock,
      idTax: draft.idTax || undefined,
      idBrand: draft.idBrand || undefined,
      idCategory: draft.idCategory || undefined,
      observation: draft.observation || undefined,
      image: draft.image || undefined,
      available: draft.available,
    };
    try {
      if (selected) {
        await productService.update(selected.id, payload);
        sileo.success({ description: t('products.updated') });
      } else {
        await productService.create({
          ...payload,
          initialStock: draft.initialStock,
          initialSupplierId: draft.initialSupplierId || undefined,
          initialBatchId: canAssignBatch ? draft.initialBatchId || undefined : undefined,
        });
        sileo.success({ description: t('products.created') });
      }
      await invalidate();
      closeDrawer();
    } catch (err) {
      setDrawerError(userFacingApiError(err, t('products.error.save')));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setDeleteTarget(null);
    try {
      await productService.delete(targetId);
      sileo.success({ description: t('products.deleted') });
      setCheckedIds((prev) => {
        const next = new Set(prev);
        next.delete(targetId);
        return next;
      });
      if (selected?.id === targetId) closeDrawer();
      await invalidate();
    } catch (err) {
      setError(userFacingApiError(err, t('products.error.delete')));
    }
  };

  const handleBulkDelete = async () => {
    setBulkDeleteOpen(false);
    try {
      await Promise.all(selectedRows.map((product) => productService.delete(product.id)));
      sileo.success({ description: t('products.deleted') });
      setCheckedIds(new Set());
      await invalidate();
    } catch (err) {
      setError(userFacingApiError(err, t('products.error.delete')));
    }
  };

  const handleBulkCategory = async () => {
    setCategoryDialogOpen(false);
    try {
      await Promise.all(
        selectedRows.map((product) => productService.update(product.id, { idCategory: bulkCategoryId || undefined })),
      );
      sileo.success({ description: t('products.updated') });
      setCheckedIds(new Set());
      await invalidate();
    } catch (err) {
      setError(userFacingApiError(err, t('products.error.save')));
    }
  };

  const handleBulkMargin = async () => {
    const margin = Number(bulkMargin);
    if (!Number.isFinite(margin) || margin < 0) return;
    setMarginDialogOpen(false);
    try {
      if (bcvRate <= 0) {
        setError(t('products.error.bcvRateRequired'));
        return;
      }
      const eligible = selectedRows.filter((product) => (product.baseCost ?? 0) > 0);
      if (eligible.length === 0) {
        setError(t('products.error.bulkMarginNoCost'));
        return;
      }
      await Promise.all(
        eligible.map((product) => {
          const dollarPrice = computePvpUsd(product.baseCost ?? 0, margin);
          const price = computePvpVes(dollarPrice, bcvRate);
          return productService.update(product.id, {
            margin,
            dollarPrice,
            price: price ?? product.price,
          });
        }),
      );
      sileo.success({ description: t('products.updated') });
      setCheckedIds(new Set());
      await invalidate();
    } catch (err) {
      setError(userFacingApiError(err, t('products.error.save')));
    }
  };

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleCheckAll = () => {
    setCheckedIds((prev) => {
      if (pageRows.length > 0 && pageRows.every((row) => prev.has(row.id))) return new Set();
      return new Set(pageRows.map((row) => row.id));
    });
  };

  return (
    <>
      <div className="flex flex-col gap-3">
        {checkedIds.size === 0 ? (
          <ProductsToolbar
            search={search}
            categoryId={categoryId}
            status={status}
            categories={categories}
            counts={{ total: kpis.total, active: kpis.active, inactive: kpis.inactive, low: kpis.lowStock }}
            bcvRate={bcvRate}
            onSearch={setSearch}
            onCategory={setCategoryId}
            onStatus={setStatus}
            onExport={() => exportProductsCsv(filtered, bcvRate)}
            onImport={() => setImportOpen(true)}
            onCreate={openCreate}
          >
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <ProductsKpiStrip
              total={kpis.total}
              categoryCount={kpis.categoryCount}
              active={kpis.active}
              inactive={kpis.inactive}
              avgMargin={kpis.avgMargin}
              lowStock={kpis.lowStock}
            />
          </ProductsToolbar>
        ) : (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <p className="text-sm text-muted-foreground">
                {tp('products.subtitle', {
                  rate:
                    bcvRate > 0
                      ? bcvRate.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                      : '—',
                })}
              </p>
            </div>
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <ProductsKpiStrip
              total={kpis.total}
              categoryCount={kpis.categoryCount}
              active={kpis.active}
              inactive={kpis.inactive}
              avgMargin={kpis.avgMargin}
              lowStock={kpis.lowStock}
            />
            <ProductsBulkBar
              selectedCount={checkedIds.size}
              totalCount={kpis.total}
              mixed={mixed || checkedIds.size < pageRows.length}
              canEdit={canEdit}
              canDelete={canDelete}
              onToggleAll={toggleCheckAll}
              onChangeCategory={() => {
                setBulkCategoryId(categories[0]?.id ?? '');
                setCategoryDialogOpen(true);
              }}
              onAdjustMargin={() => {
                const first = selectedRows[0];
                setBulkMargin(String(first ? productMargin(first) : 20));
                setMarginDialogOpen(true);
              }}
              onExport={() => exportProductsCsv(selectedRows, bcvRate)}
              onPrintLabels={() => setLabelProducts(selectedRows.map(labelProductFromProduct))}
              onDelete={() => setBulkDeleteOpen(true)}
              onClear={() => setCheckedIds(new Set())}
            />
          </>
        )}

        <ProductsTable
          products={pageRows}
          loading={isLoading}
          selectedId={selected?.id ?? null}
          checkedIds={checkedIds}
          bcvRate={bcvRate}
          page={page}
          pageSize={PRODUCTS_PAGE_SIZE}
          total={filtered.length}
          canEdit={canEdit}
          canDelete={canDelete}
          onPageChange={setPage}
          onSelect={openEdit}
          onEdit={openEdit}
          onDelete={(product) => setDeleteTarget(product)}
          onPrintLabel={(product) => setLabelProducts([labelProductFromProduct(product)])}
          onToggleCheck={toggleCheck}
          onToggleCheckAll={toggleCheckAll}
        />
      </div>

      <ProductFormDrawer
        open={drawerOpen}
        product={selected}
        categories={categories}
        brands={brands}
        taxes={taxes}
        suppliers={suppliers}
        batches={batches}
        bcvRate={bcvRate}
        canEdit={canEdit}
        canDelete={canDelete}
        canAssignBatch={canAssignBatch}
        activeCompanyName={activeCompanyName}
        showCompanyHint={companies.length > 1}
        saving={saving}
        error={drawerError}
        onClose={closeDrawer}
        onSave={(draft) => void handleSave(draft)}
        onDelete={selected ? () => setDeleteTarget(selected) : undefined}
        onBrandCreated={(brand) => setBrands((prev) => [...prev, brand])}
        onPrintLabel={(product) => setLabelProducts([product])}
      />

      <ProductImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={invalidate}
      />

      <BarcodeLabelDialog
        open={labelProducts.length > 0}
        products={labelProducts}
        bcvRate={bcvRate}
        onClose={() => setLabelProducts([])}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('products.delete')}
        message={tp('products.deleteConfirm', { name: deleteTarget?.name ?? '' })}
        confirmLabel={t('common.delete')}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        title={t('products.delete')}
        message={tp('products.bulk.deleteConfirm', { count: String(checkedIds.size) })}
        confirmLabel={t('common.delete')}
        onConfirm={() => void handleBulkDelete()}
        onCancel={() => setBulkDeleteOpen(false)}
      />

      <ProductsBulkDialogs
        categories={categories}
        categoryOpen={categoryDialogOpen}
        marginOpen={marginDialogOpen}
        categoryId={bulkCategoryId}
        margin={bulkMargin}
        onCategoryOpen={setCategoryDialogOpen}
        onMarginOpen={setMarginDialogOpen}
        onCategoryId={setBulkCategoryId}
        onMargin={setBulkMargin}
        onConfirmCategory={() => void handleBulkCategory()}
        onConfirmMargin={() => void handleBulkMargin()}
      />
    </>
  );
}
