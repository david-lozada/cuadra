import { BadRequestException } from '@nestjs/common';
import {
  PAYMENT_ACCOUNT_TYPES,
  defaultCurrencyForType,
  normalizePaymentAccountDetails,
} from '../payment-account-details';

describe('payment account details', () => {
  it('defaults VES for pago_movil and transferencia_ves', () => {
    expect(defaultCurrencyForType('pago_movil')).toBe('VES');
    expect(defaultCurrencyForType('transferencia_ves')).toBe('VES');
  });

  it('defaults USD for zelle, transferencia_usd, and binance_pay', () => {
    expect(defaultCurrencyForType('zelle')).toBe('USD');
    expect(defaultCurrencyForType('transferencia_usd')).toBe('USD');
    expect(defaultCurrencyForType('binance_pay')).toBe('USD');
  });

  it('accepts a complete pago_movil payload', () => {
    expect(
      normalizePaymentAccountDetails('pago_movil', {
        bankId: '0102',
        phoneNumber: '04141234567',
        idNumber: 'V-12345678',
        holderName: 'Bodega Central',
      }),
    ).toEqual({
      bankId: '0102',
      phoneNumber: '04141234567',
      idNumber: 'V-12345678',
      holderName: 'Bodega Central',
    });
  });

  it('rejects pago_movil without a Venezuelan bank', () => {
    expect(() =>
      normalizePaymentAccountDetails('pago_movil', {
        bankId: '9999',
        phoneNumber: '04141234567',
        idNumber: 'V-12345678',
      }),
    ).toThrow(BadRequestException);
  });

  it('requires zelle email or phone plus holder name', () => {
    expect(() =>
      normalizePaymentAccountDetails('zelle', { holderName: 'Ana' }),
    ).toThrow(BadRequestException);

    expect(
      normalizePaymentAccountDetails('zelle', {
        email: 'cobros@tienda.com',
        holderName: 'Ana Perez',
      }),
    ).toEqual({
      email: 'cobros@tienda.com',
      holderName: 'Ana Perez',
    });
  });

  it('requires a 20-digit account for transferencia_ves', () => {
    expect(() =>
      normalizePaymentAccountDetails('transferencia_ves', {
        bankId: '0134',
        accountNumber: '123',
        idNumber: 'J-123456789',
        holderName: 'Tienda CA',
      }),
    ).toThrow(BadRequestException);

    expect(
      normalizePaymentAccountDetails('transferencia_ves', {
        bankId: '0134',
        accountNumber: '01340123456789012345',
        idNumber: 'J-123456789',
        holderName: 'Tienda CA',
      }).accountNumber,
    ).toBe('01340123456789012345');
  });

  it('requires bank, account, and holder for transferencia_usd', () => {
    expect(
      normalizePaymentAccountDetails('transferencia_usd', {
        bankName: 'Chase',
        accountNumber: '123456789',
        routingNumber: '021000021',
        holderName: 'Store LLC',
        notes: 'Memo: invoice',
      }),
    ).toMatchObject({
      bankName: 'Chase',
      accountNumber: '123456789',
      holderName: 'Store LLC',
    });
  });

  it('requires binance pay id or email', () => {
    expect(() =>
      normalizePaymentAccountDetails('binance_pay', {
        holderName: 'Store',
      }),
    ).toThrow(BadRequestException);

    expect(
      normalizePaymentAccountDetails('binance_pay', {
        payId: '123456789',
        holderName: 'Store',
      }),
    ).toEqual({ payId: '123456789', holderName: 'Store' });
  });

  it('requires custom label and instructions for otro', () => {
    expect(() =>
      normalizePaymentAccountDetails('otro', { label: 'PayPal' }),
    ).toThrow(BadRequestException);

    expect(
      normalizePaymentAccountDetails('otro', {
        label: 'PayPal',
        instructions: 'paypal.me/tienda',
      }),
    ).toEqual({ label: 'PayPal', instructions: 'paypal.me/tienda' });
  });

  it('lists every supported account type', () => {
    expect(PAYMENT_ACCOUNT_TYPES).toEqual([
      'pago_movil',
      'zelle',
      'transferencia_usd',
      'transferencia_ves',
      'binance_pay',
      'otro',
    ]);
  });
});
