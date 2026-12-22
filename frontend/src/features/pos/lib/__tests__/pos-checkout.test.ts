import { describe, expect, it } from 'vitest';
import { PaymentMethod } from '../../models/pos.model';
import {
  buildFastCheckoutPayments,
  cashChange,
  isCashMethod,
  parseAmount,
} from '../pos-checkout';

describe('pos-checkout', () => {
  it('maps fast-checkout pills onto backend payment enums and currencies', () => {
    expect(buildFastCheckoutPayments('pagoMovil', 2930.51, 26.06)).toEqual([
      { method: PaymentMethod.PagoMovil, amount: 2930.51, currency: 'VES' },
    ]);
    expect(buildFastCheckoutPayments('cashVes', 2930.51, 26.06)).toEqual([
      { method: PaymentMethod.Cash, amount: 2930.51, currency: 'VES' },
    ]);
    expect(buildFastCheckoutPayments('cashUsd', 2930.51, 26.06)).toEqual([
      { method: PaymentMethod.Cash, amount: 26.06, currency: 'USD' },
    ]);
    expect(buildFastCheckoutPayments('card', 2930.51, 26.06)).toEqual([
      { method: PaymentMethod.Card, amount: 2930.51, currency: 'VES' },
    ]);
  });

  it('treats cash pills as tender methods that can produce change', () => {
    expect(isCashMethod('cashVes')).toBe(true);
    expect(isCashMethod('cashUsd')).toBe(true);
    expect(isCashMethod('pagoMovil')).toBe(false);
    expect(isCashMethod('card')).toBe(false);
  });

  it('computes vuelto from amount received without changing the sale total', () => {
    expect(cashChange(3000, 2930.51)).toBeCloseTo(69.49);
    expect(cashChange(2930.51, 2930.51)).toBe(0);
    expect(cashChange(100, 2930.51)).toBeNull();
  });

  it('parses cashier amount input with comma or dot decimals', () => {
    expect(parseAmount('3.000,50')).toBeCloseTo(3000.5);
    expect(parseAmount('3000.50')).toBeCloseTo(3000.5);
    expect(parseAmount('')).toBeNull();
  });
});
