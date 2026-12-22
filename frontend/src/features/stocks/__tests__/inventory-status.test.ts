import { describe, expect, it } from 'vitest';
import type { Product } from '@/features/products/models/product.model';
import {
  exclusiveTaxVes,
  inventoryStatus,
  inventoryValueVes,
  marginPercent,
  matchesInventoryFilter,
  stockBarPercent,
} from '@/features/stocks/lib/inventory-status';

function product(overrides: Partial<Product>): Product {
  return {
    id: '1',
    code: 'CAF-0250',
    name: 'Café',
    price: 398,
    available: true,
    stock: 3,
    minStock: 12,
    ...overrides,
  };
}

describe('inventory status helpers', () => {
  it('classifies out, low, and available stock', () => {
    expect(inventoryStatus(product({ stock: 0 }))).toBe('out');
    expect(inventoryStatus(product({ stock: 3, minStock: 12 }))).toBe('low');
    expect(inventoryStatus(product({ stock: 42, minStock: 20 }))).toBe('available');
  });

  it('filters by status chips', () => {
    const low = product({ stock: 3, minStock: 12 });
    expect(matchesInventoryFilter(low, 'low')).toBe(true);
    expect(matchesInventoryFilter(low, 'available')).toBe(false);
    expect(matchesInventoryFilter(low, 'all')).toBe(true);
  });

  it('computes inventory value, bar fill, margin, and included tax', () => {
    expect(inventoryValueVes([product({ stock: 2, price: 100 }), product({ stock: 1, price: 50 })])).toBe(250);
    expect(stockBarPercent(product({ stock: 0 }))).toBe(0);
    expect(marginPercent(398, 312)).toBeCloseTo(27.56, 1);
    expect(exclusiveTaxVes(116, 16)).toBeCloseTo(18.56, 2);
  });
});
