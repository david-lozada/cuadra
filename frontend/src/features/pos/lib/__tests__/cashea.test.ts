import { describe, expect, it } from 'vitest';
import {
  defaultDownPaymentPercent,
  downPaymentAmount,
  financedAmountFromCustomDownPayment,
  financedAmountFromDownPayment,
} from '../cashea';

describe('Cashea calculator', () => {
  it('uses 60% down payment for level 1', () => {
    expect(defaultDownPaymentPercent(1)).toBe(60);
    expect(financedAmountFromDownPayment(100, 60)).toBe(40);
    expect(downPaymentAmount(100, 60)).toBe(60);
  });

  it('uses 50% down payment for level 2 and 40% for levels 3-6', () => {
    expect(defaultDownPaymentPercent(2)).toBe(50);
    expect(defaultDownPaymentPercent(3)).toBe(40);
    expect(defaultDownPaymentPercent(6)).toBe(40);
    expect(financedAmountFromDownPayment(200, 40)).toBe(120);
  });

  it('supports a custom down payment amount for promos', () => {
    expect(financedAmountFromCustomDownPayment(100, 25)).toBe(75);
  });
});
