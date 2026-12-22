import { describe, expect, it } from 'vitest';
import { PurchaseOrderStatus, type PurchaseOrder } from '../models/purchase-order.model';
import {
  computeOrderTotals,
  matchesPurchaseOrderFilters,
  purchaseOrderKpis,
  receptionProgress,
  statusCounts,
  totalsFromOrder,
} from '../lib/purchase-order-view';

function order(partial: Partial<PurchaseOrder> & Pick<PurchaseOrder, 'id'>): PurchaseOrder {
  return {
    idSupplier: 's1',
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
    version: 1,
    date: '2026-12-21',
    status: PurchaseOrderStatus.DRAFT,
    supplier: { id: 's1', companyName: 'Distribuidora Polar C.A.', taxId: 'J-00041312-6' },
    details: [],
    ...partial,
  };
}

describe('purchase-order-view', () => {
  it('computes reception progress from line quantities', () => {
    const progress = receptionProgress(
      order({
        id: '1',
        details: [
          { id: 'd1', idProduct: 'p1', quantity: 48, receivedQuantity: 0 },
          { id: 'd2', idProduct: 'p2', quantity: 96, receivedQuantity: 40 },
        ],
      }),
    );
    expect(progress).toEqual({ ordered: 144, received: 40, pending: 104, percent: (40 / 144) * 100 });
  });

  it('filters by code, supplier, status and month', () => {
    const rows = [
      order({ id: '1', code: 'OC-0042', status: PurchaseOrderStatus.ISSUED }),
      order({
        id: '2',
        code: 'OC-0040',
        status: PurchaseOrderStatus.DRAFT,
        idSupplier: 's2',
        supplier: { id: 's2', companyName: 'Café Fama', taxId: 'J-1' },
        date: '2026-11-02',
      }),
    ];
    expect(rows.filter((row) => matchesPurchaseOrderFilters(row, 'polar', 'all', 'all', '2026-12'))).toHaveLength(1);
    expect(rows.filter((row) => matchesPurchaseOrderFilters(row, '', PurchaseOrderStatus.DRAFT, 'all', 'all'))).toHaveLength(1);
    expect(statusCounts(rows)).toMatchObject({ all: 2, ISSUED: 1, DRAFT: 1 });
  });

  it('builds month KPIs for pending receipts and drafts', () => {
    const kpis = purchaseOrderKpis(
      [
        order({
          id: '1',
          status: PurchaseOrderStatus.ISSUED,
          details: [{ id: 'd1', idProduct: 'p1', quantity: 144, receivedQuantity: 0 }],
        }),
        order({ id: '2', status: PurchaseOrderStatus.DRAFT }),
        order({ id: '3', status: PurchaseOrderStatus.RECEIVED, date: '2026-11-01' }),
      ],
      '2026-12',
      'es',
    );
    expect(kpis.monthCount).toBe(2);
    expect(kpis.pendingCount).toBe(1);
    expect(kpis.pendingUnits).toBe(144);
    expect(kpis.draftCount).toBe(1);

    const allMonths = purchaseOrderKpis(
      [
        order({
          id: '1',
          status: PurchaseOrderStatus.ISSUED,
          details: [{ id: 'd1', idProduct: 'p1', quantity: 15, receivedQuantity: 0 }],
        }),
        order({ id: '2', status: PurchaseOrderStatus.RECEIVED, date: '2025-02-01' }),
      ],
      'all',
      'es',
    );
    expect(allMonths.pendingCount).toBe(1);
    expect(allMonths.pendingUnits).toBe(15);
  });

  it('computes dual-currency totals with IVA withholding', () => {
    const totals = computeOrderTotals(
      [{ idProduct: 'p1', quantity: 12, subtotal: 148.8, subtotalUsd: 148.8 }],
      [{ id: 'p1', taxPercentage: 16 }],
      true,
      75,
    );
    expect(totals.ivaAmount).toBeCloseTo(23.808);
    expect(totals.withholdingAmount).toBeCloseTo(17.856);
    expect(totals.totalToPay).toBeCloseTo(154.752);
  });

  it('does not invent IVA on legacy orders whose stored total excludes tax', () => {
    const totals = totalsFromOrder(
      order({
        id: 'legacy',
        amount: 75000,
        amountUsd: 1041.67,
        details: [
          {
            id: 'd1',
            idProduct: 'p1',
            quantity: 5,
            subtotal: 45000,
            subtotalUsd: 625,
            product: { id: 'p1', code: 'PROD-001', name: 'Laptop', tax: { percentage: 16 } },
          },
          {
            id: 'd2',
            idProduct: 'p2',
            quantity: 10,
            subtotal: 30000,
            subtotalUsd: 416.67,
            product: { id: 'p2', code: 'PROD-002', name: 'Monitor', tax: { percentage: 16 } },
          },
        ],
      }),
    );
    expect(totals.baseAmount).toBe(75000);
    expect(totals.ivaAmount).toBe(0);
    expect(totals.amount).toBe(75000);
  });
});
