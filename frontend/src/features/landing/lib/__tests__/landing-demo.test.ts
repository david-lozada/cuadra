import { describe, expect, it } from 'vitest';
import {
  DEMO_BCV_RATE,
  DEMO_PRODUCTS,
  IVA_RATE,
  addDemoProduct,
  cartTotals,
  formatDemoMoney,
} from '../landing-demo';

describe('landing demo cart math', () => {
  it('uses a clearly labeled example BCV rate and 16% IVA', () => {
    expect(DEMO_BCV_RATE).toBeGreaterThan(0);
    expect(IVA_RATE).toBe(0.16);
    expect(DEMO_PRODUCTS.map((product) => product.id)).toEqual([
      'harina-pan',
      'cafe-500g',
      'aceite-1l',
    ]);
  });

  it('adds sample products and computes subtotal, IVA, and dual-currency totals', () => {
    const cart = addDemoProduct(addDemoProduct([], 'harina-pan'), 'aceite-1l');
    const totals = cartTotals(cart, DEMO_BCV_RATE);

    expect(cart).toEqual([
      { productId: 'harina-pan', quantity: 1 },
      { productId: 'aceite-1l', quantity: 1 },
    ]);
    expect(totals.subtotalUsd).toBeCloseTo(5.0, 2);
    expect(totals.ivaUsd).toBeCloseTo(0.8, 2);
    expect(totals.totalUsd).toBeCloseTo(5.8, 2);
    expect(totals.totalVes).toBeCloseTo(5.8 * DEMO_BCV_RATE, 2);
  });

  it('increments quantity when the same sample product is added twice', () => {
    const cart = addDemoProduct(addDemoProduct([], 'cafe-500g'), 'cafe-500g');
    expect(cart).toEqual([{ productId: 'cafe-500g', quantity: 2 }]);
  });

  it('formats USD and bolívar amounts with tabular Venezuelan grouping', () => {
    expect(formatDemoMoney(5.8, 'USD')).toBe('$5,80');
    expect(formatDemoMoney(652.21, 'VES')).toBe('Bs. 652,21');
  });
});
