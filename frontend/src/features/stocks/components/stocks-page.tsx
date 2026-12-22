'use client';

import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { SlideForm } from '@/components/ui/slide-form';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Stock, CreateStockRequest } from '@/features/stocks/models/stock.model';
import type { Product } from '@/features/products/models/product.model';
import { productService } from '@/features/products/services/product.service';
import { InventoryKpiStrip } from '@/features/stocks/components/inventory-kpi-strip';
import { InventoryTable } from '@/features/stocks/components/inventory-table';
import { InventoryToolbar } from '@/features/stocks/components/inventory-toolbar';
import { StockEntriesList } from '@/features/stocks/components/stock-entries-list';
import {
  InventoryQuickEditDrawer,
  type QuickEditDraft,
} from '@/features/stocks/components/inventory-quick-edit-drawer';
import { InventoryProductCreateForm } from '@/features/stocks/components/inventory-product-create-form';
import { StockEntryForm } from '@/features/stocks/components/stock-entry-form';
import { useInventoryCatalog } from '@/features/stocks/hooks/use-inventory-catalog';
import { applyProductStock } from '@/features/stocks/lib/apply-product-stock';
import { exportInventoryCsv } from '@/features/stocks/lib/export-inventory-csv';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel } from '@/lib/auth/roles';
import { usePlanLevel } from '@/hooks/use-plan-level';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';

export default function StocksPage() {
  const catalog = useInventoryCatalog();
  const { items: stocksData, create, update, remove } = catalog.stocks;
  const { create: createProduct } = catalog.products;
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canWriteStockByPlan = usePlanLevel('basico');
  const canAssignBatch = usePlanLevel('negocio');
  const canEdit = hasMinLevel(effectiveRoleSlug, 60) && canWriteStockByPlan;
  const canDelete = hasMinLevel(effectiveRoleSlug, 80) && canWriteStockByPlan;

  const [formOpen, setFormOpen] = useState(false);
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedStock, setSelectedStock] = useState<Stock | null>(null);
  const [formData, setFormData] = useState<CreateStockRequest & { available?: boolean }>({
    idProduct: '',
    existence: 1,
  });
  const [productForm, setProductForm] = useState({ code: '', name: '', price: 0, baseCost: 0, margin: 20 });
  const [error, setError] = useState('');
  const [drawerError, setDrawerError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Stock | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [savingDrawer, setSavingDrawer] = useState(false);

  const openCreateStock = () => {
    setSelectedProduct(null);
    setSelectedStock(null);
    setError('');
    setFormData({ idProduct: '', existence: 1 });
    setFormOpen(true);
  };

  const openEditStock = (stock: Stock) => {
    setSelectedProduct(null);
    setSelectedStock(stock);
    setError('');
    setFormData({
      idProduct: stock.idProduct,
      idSupplier: stock.idSupplier,
      idBatch: stock.idBatch,
      existence: stock.existence,
      available: stock.available,
    });
    setFormOpen(true);
  };

  const handleSaveStock = () => {
    setError('');
    setFormOpen(false);
    const afterSave = {
      onSuccess: () => {
        sileo.success({ description: selectedStock ? t('stocks.updated') : t('stocks.created') });
        void queryClient.invalidateQueries({ queryKey: ['products'] });
      },
      onError: (err: unknown) => {
        setError(userFacingApiError(err, t('stocks.error.save')));
        setFormOpen(true);
      },
    };
    if (selectedStock) {
      update.mutate(
        {
          id: selectedStock.id,
          data: {
            idProduct: formData.idProduct,
            idSupplier: formData.idSupplier,
            idBatch: canAssignBatch ? formData.idBatch : undefined,
            existence: formData.existence,
            available: formData.available,
          },
        },
        afterSave,
      );
    } else {
      create.mutate(
        {
          ...formData,
          idBatch: canAssignBatch ? formData.idBatch : undefined,
        },
        afterSave,
      );
    }
  };

  const handleDeleteStock = () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setDeleteOpen(false);
    setDeleteTarget(null);
    remove.mutate(targetId, {
      onSuccess: () => {
        sileo.success({ description: t('stocks.deleted') });
        void queryClient.invalidateQueries({ queryKey: ['products'] });
      },
      onError: (err) => {
        setError(userFacingApiError(err, t('stocks.error.delete')));
        setDeleteOpen(true);
      },
    });
  };

  const handleCreateProduct = () => {
    setError('');
    setProductFormOpen(false);
    createProduct.mutate(
      {
        code: productForm.code,
        name: productForm.name,
        price: productForm.price,
        baseCost: productForm.baseCost,
        margin: productForm.margin,
      },
      {
        onSuccess: () => sileo.success({ description: t('products.created') }),
        onError: (err) => {
          setError(userFacingApiError(err, t('products.error.save')));
          setProductFormOpen(true);
        },
      },
    );
  };

  const closeDrawer = useCallback(() => setSelectedProduct(null), []);

  const handleSaveDrawer = async (draft: QuickEditDraft) => {
    if (!selectedProduct) return;
    setDrawerError('');
    setSavingDrawer(true);
    try {
      const baseCost = catalog.bcvRate > 0 ? draft.costVes / catalog.bcvRate : draft.costVes;
      const dollarPrice = catalog.bcvRate > 0 ? draft.priceVes / catalog.bcvRate : selectedProduct.dollarPrice ?? 0;
      const margin = baseCost > 0 ? ((dollarPrice - baseCost) / baseCost) * 100 : selectedProduct.margin ?? 20;
      await productService.update(selectedProduct.id, {
        name: draft.name.trim(),
        idCategory: draft.idCategory || undefined,
        minStock: draft.minStock,
        price: draft.priceVes,
        dollarPrice,
        baseCost,
        margin,
      });
      await applyProductStock(selectedProduct.id, draft.stock, stocksData);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['products'] }),
        queryClient.invalidateQueries({ queryKey: ['stocks'] }),
      ]);
      sileo.success({ description: t('products.updated') });
      setSelectedProduct(null);
    } catch (err) {
      setDrawerError(userFacingApiError(err, t('products.error.save')));
    } finally {
      setSavingDrawer(false);
    }
  };

  const pageError = error;

  return (
    <>
      <div className="flex flex-col gap-3">
        <InventoryToolbar
          search={catalog.search}
          filter={catalog.filter}
          categoryId={catalog.categoryId}
          sort={catalog.sort}
          categories={catalog.categories}
          categoriesUnavailable={catalog.categoriesUnavailable}
          counts={catalog.counts}
          onSearch={catalog.setSearch}
          onFilter={catalog.setFilter}
          onCategory={catalog.setCategoryId}
          onSort={catalog.setSort}
          onExport={() => exportInventoryCsv(catalog.filtered)}
          onAdjust={openCreateStock}
          onCreateProduct={() => {
            setSelectedProduct(null);
            setProductForm({ code: '', name: '', price: 0, baseCost: 0, margin: 20 });
            setProductFormOpen(true);
          }}
        >
          {pageError && (
            <Alert variant="destructive">
              <AlertDescription>{pageError}</AlertDescription>
            </Alert>
          )}
          <InventoryKpiStrip
            productCount={catalog.counts.total}
            categoryCount={catalog.counts.categoryCount}
            inventoryValue={catalog.inventoryValue}
            inventoryValueUsd={catalog.bcvRate > 0 ? catalog.inventoryValue / catalog.bcvRate : null}
            lowStockCount={catalog.counts.low}
            outOfStockCount={catalog.counts.out}
          />
        </InventoryToolbar>

        <InventoryTable
          products={catalog.pageRows}
          loading={catalog.loading}
          selectedId={selectedProduct?.id ?? null}
          checkedIds={catalog.checkedIds}
          bcvRate={catalog.bcvRate}
          page={catalog.page}
          pageSize={catalog.pageSize}
          total={catalog.filtered.length}
          onPageChange={catalog.setPage}
          onSelect={(product) => {
            setDrawerError('');
            setSelectedProduct(product);
          }}
          onToggleCheck={catalog.toggleCheck}
          onToggleCheckAll={catalog.toggleCheckAll}
        />

        {canEdit && (
          <StockEntriesList
            stocks={stocksData}
            canDelete={canDelete}
            onEdit={openEditStock}
            onDelete={(stock) => {
              setDeleteTarget(stock);
              setDeleteOpen(true);
            }}
          />
        )}
      </div>

      <InventoryQuickEditDrawer
        product={selectedProduct}
        stocks={stocksData}
        categories={catalog.categories}
        bcvRate={catalog.bcvRate}
        canEdit={canEdit}
        canAssignBatch={canAssignBatch}
        saving={savingDrawer}
        error={drawerError}
        onClose={closeDrawer}
        onSave={handleSaveDrawer}
      />

      <SlideForm
        open={formOpen}
        title={selectedStock ? t('stocks.edit') : t('stocks.new')}
        onClose={() => setFormOpen(false)}
        panel={
          <StockEntryForm
            formData={formData}
            selectedStock={selectedStock}
            saving={create.isPending || update.isPending}
            canAssignBatch={canAssignBatch}
            onChange={setFormData}
            onSave={handleSaveStock}
          />
        }
      >
        <span className="hidden" />
      </SlideForm>

      <SlideForm
        open={productFormOpen}
        title={t('products.new')}
        onClose={() => setProductFormOpen(false)}
        panel={
          <InventoryProductCreateForm
            value={productForm}
            saving={createProduct.isPending}
            onChange={setProductForm}
            onSave={handleCreateProduct}
          />
        }
      >
        <span className="hidden" />
      </SlideForm>

      <ConfirmDialog
        open={deleteOpen}
        title={t('stocks.delete')}
        message={t('stocks.deleteConfirm')}
        confirmLabel={t('common.delete')}
        onConfirm={handleDeleteStock}
        onCancel={() => {
          setDeleteOpen(false);
          setDeleteTarget(null);
        }}
        loading={remove.isPending}
      />
    </>
  );
}
