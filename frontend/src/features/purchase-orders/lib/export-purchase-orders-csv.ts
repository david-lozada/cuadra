import type { PurchaseOrder } from '../models/purchase-order.model';
import { asNumber, hasWithholding, orderStatus, receptionProgress } from './purchase-order-view';

function csv(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportPurchaseOrdersCsv(orders: PurchaseOrder[]): void {
  const header = ['code', 'supplier', 'taxId', 'date', 'items', 'ordered', 'received', 'amountUsd', 'amountVes', 'status', 'withholding'];
  const rows = orders.map((order) => {
    const progress = receptionProgress(order);
    return [
      order.code ?? '',
      order.supplier?.companyName ?? '',
      order.supplier?.taxId ?? '',
      order.date ?? '',
      String(order.details?.length ?? 0),
      String(progress.ordered),
      String(progress.received),
      String(asNumber(order.amountUsd)),
      String(asNumber(order.amount)),
      orderStatus(order),
      hasWithholding(order) ? 'yes' : 'no',
    ];
  });
  const body = [header, ...rows].map((line) => line.map(csv).join(',')).join('\n');
  const blob = new Blob([body], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'pedidos.csv';
  link.click();
  URL.revokeObjectURL(url);
}
