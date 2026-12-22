import { PurchaseOrderStatus, type CreatePurchaseOrderRequest, type PurchaseOrder } from '../models/purchase-order.model';
import { asNumber, computeOrderTotals } from './purchase-order-view';

export interface DetailDraft {
  key: string;
  id?: string;
  idProduct: string;
  quantity: number;
  unitPrice: number;
  unitPriceUsd: number;
  subtotal: number;
  subtotalUsd: number;
  observation: string;
  receivedQuantity?: number;
}

export interface PurchaseOrderDraft {
  idSupplier: string;
  code: string;
  date: string;
  exchangeRate: number;
  exchangeRateDayId?: string;
  manualRate: boolean;
  applyWithholding: boolean;
  withholdingPercentage: number;
  withholdingProof: string;
  details: DetailDraft[];
}

export function emptyDetail(): DetailDraft {
  return {
    key: crypto.randomUUID(),
    idProduct: '',
    quantity: 1,
    unitPrice: 0,
    unitPriceUsd: 0,
    subtotal: 0,
    subtotalUsd: 0,
    observation: '',
  };
}

export function emptyPurchaseOrderDraft(overrides?: Partial<PurchaseOrderDraft>): PurchaseOrderDraft {
  return {
    idSupplier: '',
    code: '',
    date: new Date().toISOString().slice(0, 10),
    exchangeRate: 0,
    manualRate: false,
    applyWithholding: false,
    withholdingPercentage: 75,
    withholdingProof: '',
    details: [],
    ...overrides,
  };
}

export function draftFromOrder(order: PurchaseOrder): PurchaseOrderDraft {
  const record = order.withholdingRecords?.[0];
  const date = order.date ? new Date(order.date) : null;
  return emptyPurchaseOrderDraft({
    idSupplier: order.idSupplier,
    code: order.code ?? '',
    date: date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : '',
    exchangeRate: asNumber(order.exchangeRate),
    exchangeRateDayId: order.exchangeRateDayId,
    manualRate: !order.exchangeRateDayId && asNumber(order.exchangeRate) > 0,
    applyWithholding: !!record,
    withholdingPercentage: asNumber(record?.percentage) || 75,
    withholdingProof: record?.withholdingProof ?? '',
    details: (order.details ?? []).map((line) => ({
      key: line.id,
      id: line.id,
      idProduct: line.product?.id ?? line.idProduct,
      quantity: asNumber(line.quantity) || 1,
      unitPrice: asNumber(line.unitPrice),
      unitPriceUsd: asNumber(line.unitPriceUsd),
      subtotal: asNumber(line.subtotal),
      subtotalUsd: asNumber(line.subtotalUsd),
      observation: line.observation ?? '',
      receivedQuantity: asNumber(line.receivedQuantity),
    })),
  });
}

export function usdFromVes(ves: number, rate: number): number {
  return rate > 0 ? ves / rate : 0;
}

export function applyRateToDetails(details: DetailDraft[], rate: number): DetailDraft[] {
  return details.map((line) => {
    if (rate <= 0 || !(line.unitPrice > 0)) return line;
    const unitPriceUsd = usdFromVes(line.unitPrice, rate);
    return { ...line, unitPriceUsd, subtotalUsd: line.quantity * unitPriceUsd };
  });
}

export function toPurchaseOrderPayload(
  draft: PurchaseOrderDraft,
  products: { id: string; taxPercentage?: number }[],
): CreatePurchaseOrderRequest {
  const details = draft.details.filter((line) => line.idProduct);
  const totals = computeOrderTotals(details, products, draft.applyWithholding, draft.withholdingPercentage);
  return {
    idSupplier: draft.idSupplier,
    date: draft.date || undefined,
    amount: totals.amount,
    amountUsd: totals.amountUsd,
    baseAmount: totals.baseAmount,
    baseAmountUsd: totals.baseAmountUsd,
    ivaAmount: totals.ivaAmount,
    ivaAmountUsd: totals.ivaAmountUsd,
    exchangeRate: draft.exchangeRate || undefined,
    exchangeRateDayId: draft.manualRate ? undefined : draft.exchangeRateDayId,
    paymentMethod: 1,
    applyWithholding: draft.applyWithholding,
    withholdingPercentage: draft.applyWithholding ? draft.withholdingPercentage : undefined,
    withholdingProof: draft.applyWithholding ? draft.withholdingProof : undefined,
    details: details.map((line) => ({
      idProduct: line.idProduct,
      quantity: line.quantity || 1,
      unitPrice: line.unitPrice || 0,
      unitPriceUsd: line.unitPriceUsd || 0,
      subtotal: line.subtotal || 0,
      subtotalUsd: line.subtotalUsd || 0,
      observation: line.observation || undefined,
    })),
  };
}

export function isDraftEditable(order: PurchaseOrder | null): boolean {
  return !order?.id || order.status === PurchaseOrderStatus.DRAFT || !order.status;
}
