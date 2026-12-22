import { describe, expect, it } from 'vitest';
import type { Product } from '@/features/products/models/product.model';
import {
  catalogKpis,
  computePvpUsd,
  computePvpVes,
  exclusiveTaxAmount,
  matchesProductFilters,
  priceWithExclusiveTax,
  productPvpUsd,
  productPvpVes,
} from '@/features/products/lib/product-catalog';

function product(overrides: Partial<Product> = {}): Product {
  return {
    id: '1',
    code: '7591001002345',
    name: 'Café Fama de América 250 g',
    price: 397.46,
    dollarPrice: 3.53,
    baseCost: 2.77,
    margin: 27.6,
    minStock: 12,
    available: true,
    stock: 3,
    idCategory: 'bebidas',
    category: { id: 'bebidas', name: 'Bebidas' },
    brand: { id: 'fama', name: 'Fama de América' },
    ...overrides,
  };
}

describe('product catalog pricing', () => {
  it('computes PVP from cost and margin', () => {
    expect(computePvpUsd(2.77, 27.6)).toBeCloseTo(3.53452, 4);
    expect(computePvpVes(3.53, 112.45)).toBeCloseTo(396.9485, 3);
  });

  it('C5: PVP 116 @ 16% muestra IVA a agregar 18.56 y total 134.56', () => {
    expect(exclusiveTaxAmount(116, 16)).toBeCloseTo(18.56, 2);
    expect(priceWithExclusiveTax(116, 16)).toBeCloseTo(134.56, 2);
  });

  it('C6: BCV=0 no convierte el PVP USD a 0 bolívares', () => {
    expect(computePvpVes(10, 0)).toBeNull();
  });

  it('prefers stored dollarPrice and live BCV for VES', () => {
    const row = product();
    expect(productPvpUsd(row)).toBe(3.53);
    expect(productPvpVes(row, 112.45)).toBeCloseTo(396.9485, 3);
    expect(productPvpUsd(product({ dollarPrice: null, baseCost: null, price: 45000 }), 60)).toBeCloseTo(750, 5);
  });
});

describe('product catalog filters and KPIs', () => {
  const rows = [
    product(),
    product({ id: '2', name: 'Harina', available: false, stock: 0, minStock: 24, margin: 28.5, idCategory: 'viveres' }),
    product({ id: '3', name: 'Arroz', stock: 42, minStock: 20, margin: 28.6, idCategory: 'viveres' }),
  ];

  it('filters by search, category and status', () => {
    expect(rows.filter((row) => matchesProductFilters(row, 'café', 'all', 'all'))).toHaveLength(1);
    expect(rows.filter((row) => matchesProductFilters(row, '', 'viveres', 'all'))).toHaveLength(2);
    expect(rows.filter((row) => matchesProductFilters(row, '', 'all', 'inactive'))).toHaveLength(1);
    expect(rows.filter((row) => matchesProductFilters(row, '', 'all', 'low'))).toHaveLength(2);
  });

  it('computes KPI totals from real rows', () => {
    const kpis = catalogKpis(rows);
    expect(kpis.total).toBe(3);
    expect(kpis.active).toBe(2);
    expect(kpis.inactive).toBe(1);
    expect(kpis.lowStock).toBe(1);
    expect(kpis.avgMargin).toBeCloseTo((27.6 + 28.6) / 2, 5);
  });
});
