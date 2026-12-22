import { describe, expect, it } from 'vitest';
import {
  centsToDollarInput,
  dollarInputToCents,
  formatPlanAmount,
  serializePlanFeatures,
  splitPlanFeatures,
  translateOrFallback,
} from '../plan-form';

describe('admin plan form helpers', () => {
  it('converts integer cents to dollar inputs and back', () => {
    expect(centsToDollarInput(1200)).toBe('12.00');
    expect(centsToDollarInput(2900)).toBe('29.00');
    expect(dollarInputToCents('12.00')).toBe(1200);
    expect(dollarInputToCents('59.5')).toBe(5950);
    expect(formatPlanAmount(14900, 'usd')).toBe('149.00 USD');
  });

  it('splits known feature keys and preserves unknown ones', () => {
    expect(
      splitPlanFeatures('["basic_auth","multi_currency","legacy_pos"]'),
    ).toEqual({
      known: ['basic_auth', 'multi_currency'],
      unknown: ['legacy_pos'],
    });
  });

  it('serializes selected features without dropping unknown keys that remain checked', () => {
    expect(serializePlanFeatures(['basic_auth', 'legacy_pos', 'basic_auth'])).toBe(
      '["basic_auth","legacy_pos"]',
    );
  });

  it('falls back to the raw value when a translation key is missing', () => {
    const t = (key: string) => key;
    expect(translateOrFallback(t, 'admin.plans.currency.usd', 'USD')).toBe('USD');
    expect(translateOrFallback((key) => (key.endsWith('.usd') ? 'USD' : key), 'admin.plans.currency.usd', 'usd')).toBe('USD');
  });
});
