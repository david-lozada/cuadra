import { describe, expect, it } from 'vitest';
import { groupPurchasesByBatch } from '../purchases-by-batch';

describe('groupPurchasesByBatch', () => {
  it('agrupa líneas por lote y calcula subtotales y total general', () => {
    const result = groupPurchasesByBatch([
      {
        batch_id: 'b1',
        batch_code: 'L-001',
        batch_description: 'Harina',
        invoice_number: 'F-100',
        invoice_control_number: '00-1',
        invoice_date: '2026-12-15',
        supplier_name: 'Polar',
        product_code: 'P1',
        product_name: 'Harina PAN',
        quantity: 10,
        total_cost: 50,
      },
      {
        batch_id: 'b1',
        batch_code: 'L-001',
        batch_description: 'Harina',
        invoice_number: 'F-100',
        invoice_control_number: '00-1',
        invoice_date: '2026-12-15',
        supplier_name: 'Polar',
        product_code: 'P2',
        product_name: 'Arroz',
        quantity: 4,
        total_cost: 20,
      },
      {
        batch_id: 'b2',
        batch_code: 'L-002',
        batch_description: '',
        invoice_number: '',
        invoice_control_number: '',
        invoice_date: '',
        supplier_name: '',
        product_code: 'P3',
        product_name: 'Azúcar',
        quantity: 2,
        total_cost: 8,
      },
    ]);

    expect(result.groups).toHaveLength(2);
    expect(result.groups[0].lines).toHaveLength(2);
    expect(result.groups[0].subtotal).toBe(70);
    expect(result.groups[1].subtotal).toBe(8);
    expect(result.grandTotal).toBe(78);
    expect(result.totalQuantity).toBe(16);
  });

  it('devuelve grupos vacíos cuando no hay filas', () => {
    expect(groupPurchasesByBatch([])).toEqual({
      groups: [],
      grandTotal: 0,
      totalQuantity: 0,
    });
  });
});
