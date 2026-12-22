import type { PurchaseOrder, PurchaseOrderStatus } from '../models/purchase-order.model';
import { PurchaseOrderStatus as Status } from '../models/purchase-order.model';

export const PURCHASE_ORDERS_PAGE_SIZE = 12;

export type PurchaseOrderStatusFilter = 'all' | PurchaseOrderStatus;

export interface PurchaseOrderKpis {
  monthCount: number;
  monthLabel: string;
  pendingCount: number;
  pendingUnits: number;
  draftCount: number;
}

export interface ReceptionProgress {
  ordered: number;
  received: number;
  pending: number;
  percent: number;
}

export interface OrderTotals {
  baseAmount: number;
  baseAmountUsd: number;
  ivaAmount: number;
  ivaAmountUsd: number;
  amount: number;
  amountUsd: number;
  withholdingAmount: number;
  withholdingAmountUsd: number;
  totalToPay: number;
  totalToPayUsd: number;
}

export function asNumber(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export function orderStatus(order: PurchaseOrder): PurchaseOrderStatus {
  const status = order.status;
  if (status === Status.ISSUED || status === Status.RECEIVED || status === Status.ANNULLED) return status;
  return Status.DRAFT;
}

export function receptionProgress(order: PurchaseOrder): ReceptionProgress {
  const details = order.details ?? [];
  const ordered = details.reduce((sum, line) => sum + asNumber(line.quantity), 0);
  const received = details.reduce((sum, line) => sum + asNumber(line.receivedQuantity), 0);
  const pending = Math.max(0, ordered - received);
  const percent = ordered > 0 ? Math.min(100, (received / ordered) * 100) : 0;
  return { ordered, received, pending, percent };
}

export function hasWithholding(order: PurchaseOrder): boolean {
  return (order.withholdingRecords?.length ?? 0) > 0;
}

export function withholdingPercentage(order: PurchaseOrder): number {
  return asNumber(order.withholdingRecords?.[0]?.percentage);
}

export function orderMonthKey(order: PurchaseOrder): string {
  const raw = order.date || order.createdAt;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function currentMonthKey(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(monthKey: string, locale: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString(locale === 'en' ? 'en-US' : 'es-VE', { month: 'long', year: 'numeric' });
}

export function formatOrderDate(value: string | undefined, locale: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(locale === 'en' ? 'en-US' : 'es-VE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatOrderDateNumeric(value: string | undefined, locale: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(locale === 'en' ? 'en-US' : 'es-VE');
}

export function matchesPurchaseOrderFilters(
  order: PurchaseOrder,
  search: string,
  status: PurchaseOrderStatusFilter,
  supplierId: string,
  monthKey: string,
): boolean {
  const needle = search.trim().toLowerCase();
  if (needle) {
    const haystack = `${order.code ?? ''} ${order.supplier?.companyName ?? ''} ${order.supplier?.taxId ?? ''}`.toLowerCase();
    if (!haystack.includes(needle)) return false;
  }
  if (status !== 'all' && orderStatus(order) !== status) return false;
  if (supplierId !== 'all' && order.idSupplier !== supplierId) return false;
  if (monthKey !== 'all' && orderMonthKey(order) !== monthKey) return false;
  return true;
}

export function statusCounts(orders: PurchaseOrder[]): Record<PurchaseOrderStatusFilter, number> {
  const counts: Record<PurchaseOrderStatusFilter, number> = {
    all: orders.length,
    DRAFT: 0,
    ISSUED: 0,
    RECEIVED: 0,
    ANNULLED: 0,
  };
  for (const order of orders) {
    counts[orderStatus(order)] += 1;
  }
  return counts;
}

export function purchaseOrderKpis(orders: PurchaseOrder[], monthKey: string, locale: string): PurchaseOrderKpis {
  const visible =
    monthKey === 'all' ? orders : orders.filter((order) => orderMonthKey(order) === monthKey);
  const monthScoped =
    monthKey === 'all'
      ? orders.filter((order) => orderMonthKey(order) === currentMonthKey())
      : visible;
  const pending = visible.filter((order) => orderStatus(order) === Status.ISSUED);
  return {
    monthCount: monthScoped.length,
    monthLabel: monthLabel(monthKey === 'all' ? currentMonthKey() : monthKey, locale),
    pendingCount: pending.length,
    pendingUnits: pending.reduce((sum, order) => sum + receptionProgress(order).pending, 0),
    draftCount: visible.filter((order) => orderStatus(order) === Status.DRAFT).length,
  };
}

export function availableMonths(orders: PurchaseOrder[], now = new Date()): string[] {
  const keys = new Set<string>([currentMonthKey(now)]);
  for (const order of orders) {
    const key = orderMonthKey(order);
    if (key) keys.add(key);
  }
  return [...keys].sort((a, b) => b.localeCompare(a));
}

export function computeOrderTotals(
  details: { idProduct: string; quantity: number; subtotal: number; subtotalUsd: number }[],
  products: { id: string; taxPercentage?: number }[],
  applyWithholding: boolean,
  withholdingPercentageValue: number,
): OrderTotals {
  const baseAmount = details.reduce((sum, line) => sum + asNumber(line.subtotal), 0);
  const baseAmountUsd = details.reduce((sum, line) => sum + asNumber(line.subtotalUsd), 0);
  const ivaAmount = details.reduce((sum, line) => {
    const product = products.find((item) => item.id === line.idProduct);
    return sum + asNumber(line.subtotal) * (asNumber(product?.taxPercentage) / 100);
  }, 0);
  const ivaAmountUsd = details.reduce((sum, line) => {
    const product = products.find((item) => item.id === line.idProduct);
    return sum + asNumber(line.subtotalUsd) * (asNumber(product?.taxPercentage) / 100);
  }, 0);
  const amount = baseAmount + ivaAmount;
  const amountUsd = baseAmountUsd + ivaAmountUsd;
  const pct = applyWithholding ? asNumber(withholdingPercentageValue) / 100 : 0;
  const withholdingAmount = ivaAmount * pct;
  const withholdingAmountUsd = ivaAmountUsd * pct;
  return {
    baseAmount,
    baseAmountUsd,
    ivaAmount,
    ivaAmountUsd,
    amount,
    amountUsd,
    withholdingAmount,
    withholdingAmountUsd,
    totalToPay: amount - withholdingAmount,
    totalToPayUsd: amountUsd - withholdingAmountUsd,
  };
}

export function totalsFromOrder(order: PurchaseOrder): OrderTotals {
  const record = order.withholdingRecords?.[0];
  const details = order.details ?? [];
  const computedBase = details.reduce((sum, line) => sum + asNumber(line.subtotal), 0);
  const computedBaseUsd = details.reduce((sum, line) => sum + asNumber(line.subtotalUsd), 0);
  const taxOf = (line: (typeof details)[number]) =>
    asNumber(line.product?.taxPercentage ?? line.product?.tax?.percentage);
  const computedIva = details.reduce((sum, line) => sum + asNumber(line.subtotal) * (taxOf(line) / 100), 0);
  const computedIvaUsd = details.reduce((sum, line) => sum + asNumber(line.subtotalUsd) * (taxOf(line) / 100), 0);
  const storedAmount = asNumber(order.amount);
  const storedAmountUsd = asNumber(order.amountUsd);
  const baseAmount = asNumber(order.baseAmount) || computedBase;
  const baseAmountUsd = asNumber(order.baseAmountUsd) || computedBaseUsd;
  const storedIva = asNumber(order.ivaAmount);
  const storedIvaUsd = asNumber(order.ivaAmountUsd);
  const ivaIncluded = storedAmount > 0 && Math.abs(storedAmount - (baseAmount + computedIva)) < 0.05;
  const ivaAmount = storedIva || (ivaIncluded ? computedIva : 0);
  const ivaAmountUsd = storedIvaUsd || (ivaIncluded ? computedIvaUsd : 0);
  const amount = storedAmount || baseAmount + ivaAmount;
  const amountUsd = storedAmountUsd || baseAmountUsd + ivaAmountUsd;
  const withholdingAmount = asNumber(record?.withheldAmount);
  const withholdingAmountUsd = asNumber(record?.withheldAmountUsd);
  return {
    baseAmount,
    baseAmountUsd,
    ivaAmount,
    ivaAmountUsd,
    amount,
    amountUsd,
    withholdingAmount,
    withholdingAmountUsd,
    totalToPay: amount - withholdingAmount,
    totalToPayUsd: amountUsd - withholdingAmountUsd,
  };
}

export function statusTone(status: PurchaseOrderStatus): string {
  if (status === Status.ISSUED) return 'bg-highlight';
  if (status === Status.RECEIVED) return 'bg-primary';
  if (status === Status.ANNULLED) return 'bg-destructive';
  return 'bg-muted-foreground';
}

export function statusBadgeClass(status: PurchaseOrderStatus): string {
  if (status === Status.ISSUED) return 'bg-highlight/12 text-highlight';
  if (status === Status.RECEIVED) return 'bg-primary/12 text-primary';
  if (status === Status.ANNULLED) return 'bg-destructive/13 text-destructive';
  return 'bg-muted text-muted-foreground';
}
