import { describe, expect, it } from 'vitest';
import {
  formatBs,
  formatUsd,
  resolveProductPrices,
  stockTone,
} from '../pos-pricing';

describe('pos-pricing', () => {
  it('prefers USD list price converted at the live rate', () => {
    const prices = resolveProductPrices({ price: 100, priceUsd: 1.5 }, 112.45);
    expect(prices.unitPrice).toBeCloseTo(168.675);
    expect(prices.unitPriceUsd).toBe(1.5);
  });

  it('falls back to bolivar price and derives USD from the rate', () => {
    const prices = resolveProductPrices({ price: 168.5 }, 112.45);
    expect(prices.unitPrice).toBe(168.5);
    expect(prices.unitPriceUsd).toBeCloseTo(168.5 / 112.45);
  });

  it('formats bolivar and dollar amounts with tabular-friendly decimals', () => {
    expect(formatBs(168.5)).toBe('Bs. 168,50');
    expect(formatUsd(1.5)).toBe('$ 1.50');
  });

  it('classifies stock badges for out, low, and healthy quantities', () => {
    expect(stockTone(0)).toBe('out');
    expect(stockTone(4)).toBe('low');
    expect(stockTone(42)).toBe('ok');
    expect(stockTone(10, 20)).toBe('low');
  });
});
