import { describe, expect, it } from 'vitest';
import { isPagoMovilFormComplete, vesEquivalent } from '../pago-movil-form';

describe('isPagoMovilFormComplete', () => {
  it('requires bank, phone, and reference', () => {
    expect(
      isPagoMovilFormComplete({
        bankId: '0134',
        phoneNumber: '04141234567',
        reference: '123456',
      }),
    ).toBe(true);
    expect(
      isPagoMovilFormComplete({
        bankId: '',
        phoneNumber: '04141234567',
        reference: '123456',
      }),
    ).toBe(false);
    expect(
      isPagoMovilFormComplete({
        bankId: '0134',
        phoneNumber: '  ',
        reference: '123456',
      }),
    ).toBe(false);
  });
});

describe('vesEquivalent', () => {
  it('converts USD using the current exchange rate', () => {
    expect(vesEquivalent(29, 112.45)).toBe(3261.05);
  });

  it('returns null when no rate is available', () => {
    expect(vesEquivalent(29, null)).toBeNull();
    expect(vesEquivalent(29, 0)).toBeNull();
  });
});
