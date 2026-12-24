'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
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
import { StockEntryForm } from '@/features/stocks/components/stock-entry-form';
import { useInventoryCatalog } from '@/features/stocks/hooks/use-inventory-catalog';
import { applyProductStock } from '@/features/stocks/lib/apply-product-stock';
import { productMinStock, productStock } from '@/features/stocks/lib/inventory-status';
import { exportInventoryCsv } from '@/features/stocks/lib/export-inventory-csv';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel } from '@/lib/auth/roles';
import { usePlanLevel } from '@/hooks/use-plan-level';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';

export default function StocksPage() {
  const catalog = useInventoryCatalog();
  const catalogProducts = catalog.products.items;
  const setCatalogSearch = catalog.setSearch;
  const { items: stocksData, create, update, remove } = catalog.stocks;
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const highlightedProductId = searchParams.get('productId');
  const { t } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canWriteStockByPlan = usePlanLevel('basico');
  const canAssignBatch = usePlanLevel('negocio');
  const canEdit = hasMinLevel(effectiveRoleSlug, 60) && canWriteStockByPlan;
  const canDelete = hasMinLevel(effectiveRoleSlug, 80) && canWriteStockByPlan;

  const [formOpen, setFormOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedStock, setSelectedStock] = useState<Stock | null>(null);
  const [formData, setFormData] = useState<CreateStockRequest & { available?: boolean }>({
    idProduct: '',
    existence: 1,
  });
  const [error, setError] = useState('');
  const [drawerError, setDrawerError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Stock | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [savingDrawer, setSavingDrawer] = useState(false);
  const openedFromQuery = useRef(false);

  useEffect(() => {
    if (!highlightedProductId || openedFromQuery.current) return;
    const match = catalogProducts.find((product) => product.id === highlightedProductId);
    if (!match) return;
    openedFromQuery.current = true;
    setCatalogSearch(match.code);
    setSelectedProduct(match);
  }, [highlightedProductId, catalogProducts, setCatalogSearch]);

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
            idSupplier: formData.idSupplier || null,
            idBatch: canAssignBatch ? formData.idBatch || null : undefined,
            existence: formData.existence,
            available: formData.available ?? true,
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

  const closeDrawer = useCallback(() => setSelectedProduct(null), []);

  const handleSaveDrawer = async (draft: QuickEditDraft) => {
    if (!selectedProduct) return;
    setDrawerError('');
    setSavingDrawer(true);
    try {
      if (draft.minStock !== productMinStock(selectedProduct)) {
        await productService.update(selectedProduct.id, {
          minStock: draft.minStock,
        });
      }
      if (draft.stock !== productStock(selectedProduct)) {
        await applyProductStock(selectedProduct.id, draft.stock, draft.reason);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['products'] }),
        queryClient.invalidateQueries({ queryKey: ['stocks'] }),
      ]);
      sileo.success({ description: t('stocks.updated') });
      setSelectedProduct(null);
    } catch (err) {
      setDrawerError(userFacingApiError(err, t('stocks.error.save')));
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
          selectedId={selectedProduct?.id ?? highlightedProductId}
          checkedIds={catalog.checkedIds}
          bcvRate={catalog.bcvRate}
          page={catalog.page}
          pageSize={catalog.pageSize}
          total={catalog.filtered.length}
          catalogEmpty={catalog.products.items.length === 0}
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
