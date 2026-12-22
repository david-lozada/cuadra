'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { usePurchaseOrders } from '@/features/purchase-orders/hooks/use-purchase-orders';
import type { PurchaseOrder } from '@/features/purchase-orders/models/purchase-order.model';
import { purchaseOrderService } from '@/features/purchase-orders/services/purchase-order.service';
import { PurchaseOrderDrawer } from './purchase-order-drawer';
import { PurchaseOrdersKpiStrip } from './purchase-orders-kpi-strip';
import { PurchaseOrdersTable } from './purchase-orders-table';
import { PurchaseOrdersToolbar } from './purchase-orders-toolbar';
import { exportPurchaseOrdersCsv } from '../lib/export-purchase-orders-csv';
import {
  PURCHASE_ORDERS_PAGE_SIZE,
  availableMonths,
  matchesPurchaseOrderFilters,
  purchaseOrderKpis,
  statusCounts,
  type PurchaseOrderStatusFilter,
} from '../lib/purchase-order-view';
import { usePurchaseOrderLookups } from '../hooks/use-purchase-order-lookups';
import { usePurchaseOrderWorkspace } from '../hooks/use-purchase-order-workspace';
import { useI18n } from '@/i18n';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel } from '@/lib/auth/roles';
import { usePlanLevel } from '@/hooks/use-plan-level';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { sileo } from 'sileo';
import { PlanReadonlyBanner } from '@/components/plan/plan-readonly-banner';

export default function PurchaseOrdersPage() {
  const { items: orders, isLoading, create, update, remove } = usePurchaseOrders();
  const { t, tp, locale } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canWriteByPlan = usePlanLevel('negocio');
  const canEdit = hasMinLevel(effectiveRoleSlug, 60) && canWriteByPlan;
  const canDelete = hasMinLevel(effectiveRoleSlug, 80) && canWriteByPlan;

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<PurchaseOrderStatusFilter>('all');
  const [supplierId, setSupplierId] = useState('all');
  const [monthKey, setMonthKey] = useState('all');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<PurchaseOrder | null>(null);
  const handleLookupError = useCallback(() => setError(t('purchaseOrders.error.load')), [t]);
  const { suppliers, products, companies, exchangeRateDays, bcvRate } = usePurchaseOrderLookups(handleLookupError);
  const isWithholdingAgent = companies[0]?.isWithholdingAgent ?? false;
  const workspace = usePurchaseOrderWorkspace({
    products,
    exchangeRateDays,
    bcvRate,
    isWithholdingAgent,
    withholdingPercentage: companies[0]?.withholdingPercentage ?? 75,
    onPageError: setError,
    onReceivedAll: () => setStatus('all'),
  });

  useEffect(() => {
    setPage(1);
  }, [search, status, supplierId, monthKey]);

  const months = useMemo(() => availableMonths(orders), [orders]);
  const scoped = useMemo(
    () => orders.filter((order) => matchesPurchaseOrderFilters(order, search, 'all', supplierId, monthKey)),
    [orders, search, supplierId, monthKey],
  );
  const counts = useMemo(() => statusCounts(scoped), [scoped]);
  const kpis = useMemo(() => purchaseOrderKpis(scoped, monthKey, locale), [scoped, monthKey, locale]);
  const filtered = useMemo(
    () =>
      [...orders]
        .filter((order) => matchesPurchaseOrderFilters(order, search, status, supplierId, monthKey))
        .sort((a, b) => new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime()),
    [orders, search, status, supplierId, monthKey],
  );
  const pageRows = filtered.slice((page - 1) * PURCHASE_ORDERS_PAGE_SIZE, page * PURCHASE_ORDERS_PAGE_SIZE);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    try {
      await purchaseOrderService.delete(id);
      sileo.success({ description: t('purchaseOrders.deleted') });
      if (workspace.state.selected?.id === id) workspace.close();
      await workspace.invalidate();
    } catch (err) {
      setError(userFacingApiError(err, t('purchaseOrders.error.delete')));
    }
  };

  return (
    <>
      <div className="flex flex-col gap-3">
        {!canWriteByPlan && <PlanReadonlyBanner messageKey="plan.readonly.purchaseOrders" />}
        <PurchaseOrdersToolbar
          search={search}
          status={status}
          supplierId={supplierId}
          monthKey={monthKey}
          suppliers={suppliers}
          months={months}
          counts={counts}
          bcvRate={bcvRate}
          onSearch={setSearch}
          onStatus={setStatus}
          onSupplier={setSupplierId}
          onMonth={setMonthKey}
          onExport={() => exportPurchaseOrdersCsv(filtered)}
          onCreate={workspace.openCreate}
        />

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <PurchaseOrdersKpiStrip kpis={kpis} />

        <PurchaseOrdersTable
          orders={pageRows}
          loading={isLoading}
          selectedId={workspace.state.selected?.id ?? null}
          page={page}
          pageSize={PURCHASE_ORDERS_PAGE_SIZE}
          total={filtered.length}
          canEdit={canEdit}
          canDelete={canDelete}
          emptyHint={canWriteByPlan ? undefined : t('purchaseOrders.emptyHintReadonly')}
          onPageChange={setPage}
          onSelect={(order) => void workspace.openView(order)}
          onReceive={(order) => void workspace.openReceive(order)}
          onEdit={(order) => void workspace.openEdit(order)}
          onPrint={(order) => void workspace.handlePrint(order)}
          onDelete={setDeleteTarget}
        />
      </div>

      <PurchaseOrderDrawer
        open={workspace.state.open}
        mode={workspace.state.mode}
        order={workspace.state.selected}
        draft={workspace.state.draft}
        suppliers={suppliers}
        products={products}
        exchangeRateDays={exchangeRateDays}
        isWithholdingAgent={isWithholdingAgent}
        canEdit={canEdit}
        canDelete={canDelete}
        saving={workspace.state.saving || create.isPending || update.isPending}
        uploading={workspace.state.uploading}
        error={workspace.state.error}
        receiveQty={workspace.state.receiveQty}
        onDraftChange={(draft) => workspace.dispatch({ type: 'draft', draft })}
        onReceiveQty={(receiveQty) => workspace.dispatch({ type: 'receiveQty', receiveQty })}
        onClose={workspace.close}
        onSave={() => void workspace.handleSave()}
        onIssue={() => void workspace.handleIssue()}
        onStatusChange={(next) => void workspace.handleStatusChange(next)}
        onStartReceive={workspace.startReceive}
        onConfirmReceive={() => void workspace.handleConfirmReceive()}
        onFileUpload={(event) => void workspace.handleFileUpload(event)}
        onPrint={() => void workspace.handlePrint()}
        onDelete={() => workspace.state.selected && setDeleteTarget(workspace.state.selected)}
        onEdit={() => workspace.dispatch({ type: 'mode', mode: 'edit' })}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('purchaseOrders.delete')}
        message={tp('purchaseOrders.deleteConfirm', { code: deleteTarget?.code ?? '' })}
        confirmLabel={t('common.delete')}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
        loading={remove.isPending}
      />
    </>
  );
}
