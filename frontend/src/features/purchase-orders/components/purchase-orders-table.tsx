'use client';

import { MoreHorizontal, Package, Paperclip, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { TableActionTooltip } from '@/components/ui/table-action-tooltip';
import { formatUsd, formatVes } from '@/features/directory/lib/format';
import { useI18n } from '@/i18n';
import { TableKeyboardRoot } from '@/components/ui/table-keyboard-root';
import type { PurchaseOrder } from '../models/purchase-order.model';
import { PurchaseOrderStatus } from '../models/purchase-order.model';
import {
  asNumber,
  formatOrderDate,
  hasWithholding,
  orderStatus,
  receptionProgress,
  statusBadgeClass,
  statusTone,
} from '../lib/purchase-order-view';

interface PurchaseOrdersTableProps {
  orders: PurchaseOrder[];
  loading: boolean;
  selectedId: string | null;
  page: number;
  pageSize: number;
  total: number;
  canEdit: boolean;
  canDelete: boolean;
  emptyHint?: string;
  onPageChange: (page: number) => void;
  onSelect: (order: PurchaseOrder) => void;
  onReceive: (order: PurchaseOrder) => void;
  onEdit: (order: PurchaseOrder) => void;
  onPrint: (order: PurchaseOrder) => void;
  onDelete: (order: PurchaseOrder) => void;
}

const STATUS_KEY: Record<string, string> = {
  DRAFT: 'purchaseOrders.status.draft',
  ISSUED: 'purchaseOrders.status.issued',
  RECEIVED: 'purchaseOrders.status.received',
  ANNULLED: 'purchaseOrders.status.annulled',
};

export function PurchaseOrdersTable({
  orders,
  loading,
  selectedId,
  page,
  pageSize,
  total,
  canEdit,
  canDelete,
  emptyHint,
  onPageChange,
  onSelect,
  onReceive,
  onEdit,
  onPrint,
  onDelete,
}: PurchaseOrdersTableProps) {
  const { t, tp, locale } = useI18n();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  if (loading) {
    return (
      <div className="space-y-2 rounded-xl border border-border bg-card p-4" aria-busy="true">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card" data-testid="purchase-orders-table">
        <EmptyState icon={Package} title={t('purchaseOrders.empty')} description={emptyHint ?? t('purchaseOrders.emptyHint')} />
      </div>
    );
  }

  return (
    <TableKeyboardRoot
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
      data-testid="purchase-orders-table"
      onPagePrev={() => onPageChange(page - 1)}
      onPageNext={() => onPageChange(page + 1)}
      canPagePrev={page > 1}
      canPageNext={page < totalPages}
    >
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full border-collapse" aria-label={t('purchaseOrders.tableLabel')}>
          <thead>
            <tr className="bg-elevated/60 text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
              <th className="px-2.5 py-2.5">{t('purchaseOrders.field.code')}</th>
              <th className="px-2.5 py-2.5">{t('purchaseOrders.field.supplier')}</th>
              <th className="px-2.5 py-2.5">{t('purchaseOrders.field.date')}</th>
              <th className="px-2.5 py-2.5">{t('purchaseOrders.field.items')}</th>
              <th className="px-2.5 py-2.5">{t('purchaseOrders.field.reception')}</th>
              <th className="px-2.5 py-2.5 text-right">{t('purchaseOrders.field.amountShort')}</th>
              <th className="px-2.5 py-2.5">{t('purchaseOrders.field.status')}</th>
              <th className="w-[118px] px-2.5 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const selected = order.id === selectedId;
              const status = orderStatus(order);
              const annulled = status === PurchaseOrderStatus.ANNULLED;
              return (
                <tr
                  key={order.id}
                  tabIndex={0}
                  className={`cursor-pointer border-b border-border/70 text-[12.5px] last:border-b-0 ${
                    selected ? 'bg-primary/10 shadow-[inset_3px_0_0_var(--primary)]' : 'hover:bg-muted/40'
                  }`}
                  onClick={() => onSelect(order)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelect(order);
                    }
                  }}
                >
                  <td className="h-[46px] px-2.5">
                    <div className="flex items-center gap-2">
                      <span className={`inline-block h-[7px] w-[7px] rounded-full ${statusTone(status)}`} />
                      <span className="font-mono text-xs font-semibold">{order.code || `#${order.id.slice(0, 8)}`}</span>
                      {hasWithholding(order) && (
                        <span title={t('purchaseOrders.withholdingHint')} className="text-warning">
                          <Paperclip className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-2.5">
                    <div className={`font-semibold ${annulled ? 'text-muted-foreground' : ''}`}>
                      {order.supplier?.companyName ?? '—'}
                    </div>
                    <div className="mt-px font-mono text-[10.5px] text-muted-foreground">{order.supplier?.taxId || '—'}</div>
                  </td>
                  <td className="px-2.5 tabular-nums text-muted-foreground">{formatOrderDate(order.date, locale)}</td>
                  <td className="px-2.5 tabular-nums text-foreground/80">
                    {order.details?.length ?? 0}{' '}
                    <span className="text-[11px] text-muted-foreground">{t('purchaseOrders.productsShort')}</span>
                  </td>
                  <td className="px-2.5">
                    <ReceptionCell order={order} />
                  </td>
                  <td className="px-2.5 text-right">
                    <div className={`font-semibold tabular-nums ${annulled ? 'text-muted-foreground line-through' : ''}`}>
                      {formatUsd(asNumber(order.amountUsd), locale)}
                    </div>
                    <div className="mt-px text-[11px] tabular-nums text-muted-foreground">{formatVes(asNumber(order.amount), locale)}</div>
                  </td>
                  <td className="px-2.5">
                    <span className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold ${statusBadgeClass(status)}`}>
                      {t(STATUS_KEY[status])}
                    </span>
                  </td>
                  <td className="px-2.5" onClick={(e) => e.stopPropagation()}>
                    <RowActions
                      order={order}
                      canEdit={canEdit}
                      canDelete={canDelete}
                      onReceive={onReceive}
                      onEdit={onEdit}
                      onPrint={onPrint}
                      onDelete={onDelete}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 p-3 lg:hidden">
        {orders.map((order) => {
          const selected = order.id === selectedId;
          const status = orderStatus(order);
          return (
            <div
              key={order.id}
              className={`rounded-xl border p-3 ${selected ? 'border-primary/55 bg-primary/10' : 'border-border bg-background'}`}
            >
              <button type="button" className="w-full text-left" onClick={() => onSelect(order)}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`inline-block h-[7px] w-[7px] rounded-full ${statusTone(status)}`} />
                      <span className="font-mono text-xs font-semibold">{order.code || `#${order.id.slice(0, 8)}`}</span>
                      {hasWithholding(order) && <Paperclip className="h-3 w-3 text-warning" />}
                    </div>
                    <div className="mt-1 truncate font-semibold">{order.supplier?.companyName ?? '—'}</div>
                    <div className="font-mono text-[11px] text-muted-foreground">{order.supplier?.taxId || '—'}</div>
                  </div>
                  <span className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold ${statusBadgeClass(status)}`}>
                    {t(STATUS_KEY[status])}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="tabular-nums">{formatOrderDate(order.date, locale)}</span>
                  <span className="font-semibold tabular-nums text-foreground">{formatUsd(asNumber(order.amountUsd), locale)}</span>
                </div>
                <div className="mt-2">
                  <ReceptionCell order={order} />
                </div>
              </button>
              <div className="mt-2 flex justify-end">
                <RowActions
                  order={order}
                  canEdit={canEdit}
                  canDelete={canDelete}
                  onReceive={onReceive}
                  onEdit={onEdit}
                  onPrint={onPrint}
                  onDelete={onDelete}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-auto flex flex-col gap-2 border-t border-border px-3.5 py-2.5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span>
          {tp('purchaseOrders.showing', { shown: String(total), total: String(total) })}
          {' · '}
          <Paperclip className="mb-px inline h-3 w-3 text-warning" /> {t('purchaseOrders.withholdingLegend')}
        </span>
        <div className="flex items-center gap-3">
          <span>
            {t('purchaseOrders.rowsPerPage')} <b className="text-foreground/80">{pageSize}</b>
          </span>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
              {t('common.previous')}
            </Button>
            <span className="grid min-w-7 place-items-center rounded-md border border-border bg-muted px-2 tabular-nums text-foreground">
              {page}
            </span>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
              {t('common.next')}
            </Button>
          </div>
        </div>
      </div>
      <span className="sr-only">{tp('purchaseOrders.showingRange', { start: String(start), end: String(end), total: String(total) })}</span>
    </TableKeyboardRoot>
  );
}

function ReceptionCell({ order }: { order: PurchaseOrder }) {
  const { t, tp } = useI18n();
  const status = orderStatus(order);
  const progress = receptionProgress(order);
  if (status === PurchaseOrderStatus.DRAFT || status === PurchaseOrderStatus.ANNULLED) {
    return (
      <div className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
        <span>—</span>
        <span className="tabular-nums">{tp('purchaseOrders.orderedUnits', { count: String(progress.ordered) })}</span>
      </div>
    );
  }
  const complete = progress.pending === 0 && progress.ordered > 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-[5px] w-16 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full ${complete ? 'bg-primary' : progress.received > 0 ? 'bg-highlight' : 'bg-muted-foreground/40'}`}
          style={{ width: `${progress.percent}%` }}
        />
      </div>
      <span className={`tabular-nums text-[11.5px] ${complete ? 'text-primary' : 'text-foreground/80'}`}>
        {progress.received}/{progress.ordered}
      </span>
      <span className="sr-only">{t('purchaseOrders.field.reception')}</span>
    </div>
  );
}

function RowActions({
  order,
  canEdit,
  canDelete,
  onReceive,
  onEdit,
  onPrint,
  onDelete,
}: {
  order: PurchaseOrder;
  canEdit: boolean;
  canDelete: boolean;
  onReceive: (order: PurchaseOrder) => void;
  onEdit: (order: PurchaseOrder) => void;
  onPrint: (order: PurchaseOrder) => void;
  onDelete: (order: PurchaseOrder) => void;
}) {
  const { t } = useI18n();
  const status = orderStatus(order);
  const pending = receptionProgress(order).pending > 0;
  return (
    <div className="flex items-center justify-end gap-1 text-muted-foreground">
      {canEdit && status === PurchaseOrderStatus.ISSUED && pending && (
        <button
          type="button"
          className="inline-flex h-[26px] items-center gap-1 rounded-md border border-primary/35 bg-primary/10 px-2 text-[11.5px] font-semibold text-primary"
          onClick={() => onReceive(order)}
        >
          <Package className="h-3.5 w-3.5" />
          {t('purchaseOrders.receive')}
        </button>
      )}
      {canEdit && status === PurchaseOrderStatus.DRAFT && (
        <TableActionTooltip label={t('purchaseOrders.edit')}>
          <button
            type="button"
            data-testid="edit-btn"
            className="grid h-[26px] w-[26px] place-items-center rounded-md hover:bg-muted hover:text-foreground"
            aria-label={t('purchaseOrders.edit')}
            onClick={() => onEdit(order)}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </TableActionTooltip>
      )}
      <DropdownMenu>
        <TableActionTooltip label={t('common.more')}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="grid h-[26px] w-[26px] place-items-center rounded-md hover:bg-muted hover:text-foreground"
              aria-label={t('common.more')}
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>
          </DropdownMenuTrigger>
        </TableActionTooltip>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => onPrint(order)}>{t('purchaseOrders.print')}</DropdownMenuItem>
          {canDelete && (
            <DropdownMenuItem variant="destructive" onClick={() => onDelete(order)}>
              {t('common.delete')}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
