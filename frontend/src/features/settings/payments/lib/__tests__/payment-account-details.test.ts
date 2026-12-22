import { describe, expect, it } from 'vitest';
import {
  formatAccountSummary,
  validatePaymentAccountDetails,
} from '../payment-account-details';

describe('validatePaymentAccountDetails', () => {
  it('accepts a complete pago movil account', () => {
    expect(
      validatePaymentAccountDetails('pago_movil', {
        bankId: '0102',
        phoneNumber: '04141234567',
        idNumber: 'V-12345678',
      }),
    ).toBeNull();
  });

  it('rejects zelle without email or phone', () => {
    expect(
      validatePaymentAccountDetails('zelle', { holderName: 'Ana' }),
    ).toBe('collectionMethods.error.zelleContact');
  });

  it('rejects a short VES account number', () => {
    expect(
      validatePaymentAccountDetails('transferencia_ves', {
        bankId: '0134',
        accountNumber: '123',
        idNumber: 'J-123456789',
        holderName: 'Tienda',
      }),
    ).toBe('collectionMethods.error.accountNumber');
  });
});

describe('formatAccountSummary', () => {
  it('joins pago movil receiving details', () => {
    expect(
      formatAccountSummary('pago_movil', {
        bankId: '0102',
        phoneNumber: '04141234567',
        idNumber: 'V-1',
      }),
    ).toBe('0102 · 04141234567 · V-1');
  });
});
