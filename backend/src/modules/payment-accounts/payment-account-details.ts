import { BadRequestException } from '@nestjs/common';

export const PAYMENT_ACCOUNT_TYPES = [
  'pago_movil',
  'zelle',
  'transferencia_usd',
  'transferencia_ves',
  'binance_pay',
  'otro',
] as const;

export type PaymentAccountType = (typeof PAYMENT_ACCOUNT_TYPES)[number];
export type PaymentAccountCurrency = 'VES' | 'USD';

export const VENEZUELA_BANK_IDS = [
  '0102',
  '0104',
  '0105',
  '0108',
  '0114',
  '0115',
  '0116',
  '0128',
  '0134',
  '0137',
  '0138',
  '0146',
  '0151',
  '0156',
  '0157',
  '0163',
  '0166',
  '0168',
  '0171',
  '0172',
  '0173',
  '0174',
  '0175',
  '0176',
  '0177',
  '0178',
  '0190',
  '0191',
] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VE_PHONE_RE = /^(?:\+58|0)?4\d{9}$/;
const ID_NUMBER_RE = /^[VEJGPCvejgpc]-?\d{5,12}$|^\d{5,12}$/;
const ACCOUNT_VES_RE = /^\d{20}$/;

export function isPaymentAccountType(
  value: string,
): value is PaymentAccountType {
  return (PAYMENT_ACCOUNT_TYPES as readonly string[]).includes(value);
}

export function defaultCurrencyForType(
  type: PaymentAccountType,
): PaymentAccountCurrency | null {
  if (type === 'pago_movil' || type === 'transferencia_ves') return 'VES';
  if (type === 'otro') return null;
  return 'USD';
}

function asRecord(details: unknown): Record<string, unknown> {
  if (!details || typeof details !== 'object' || Array.isArray(details)) {
    throw new BadRequestException('PAYMENT_ACCOUNT.INVALID_DETAILS');
  }
  return details as Record<string, unknown>;
}

function requiredString(
  details: Record<string, unknown>,
  field: string,
): string {
  const value = details[field];
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestException(
      `PAYMENT_ACCOUNT.MISSING_${field.toUpperCase()}`,
    );
  }
  return value.trim();
}

function optionalString(
  details: Record<string, unknown>,
  field: string,
): string | undefined {
  const value = details[field];
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') {
    throw new BadRequestException(
      `PAYMENT_ACCOUNT.INVALID_${field.toUpperCase()}`,
    );
  }
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function assertBankId(bankId: string) {
  if (!(VENEZUELA_BANK_IDS as readonly string[]).includes(bankId)) {
    throw new BadRequestException('PAYMENT_ACCOUNT.INVALID_BANK');
  }
}

function assertVePhone(phone: string) {
  const digits = phone.replace(/[\s-]/g, '');
  if (!VE_PHONE_RE.test(digits)) {
    throw new BadRequestException('PAYMENT_ACCOUNT.INVALID_PHONE');
  }
  return digits;
}

function assertIdNumber(idNumber: string) {
  if (!ID_NUMBER_RE.test(idNumber.replace(/\s/g, ''))) {
    throw new BadRequestException('PAYMENT_ACCOUNT.INVALID_ID_NUMBER');
  }
}

function assertEmail(email: string) {
  if (!EMAIL_RE.test(email)) {
    throw new BadRequestException('PAYMENT_ACCOUNT.INVALID_EMAIL');
  }
}

export function normalizePaymentAccountDetails(
  type: PaymentAccountType,
  raw: unknown,
): Record<string, string> {
  const details = asRecord(raw);

  if (type === 'pago_movil') {
    const bankId = requiredString(details, 'bankId');
    assertBankId(bankId);
    const phoneNumber = assertVePhone(requiredString(details, 'phoneNumber'));
    const idNumber = requiredString(details, 'idNumber');
    assertIdNumber(idNumber);
    const holderName = optionalString(details, 'holderName');
    return {
      bankId,
      phoneNumber,
      idNumber,
      ...(holderName ? { holderName } : {}),
    };
  }

  if (type === 'zelle') {
    const email = optionalString(details, 'email');
    const phone = optionalString(details, 'phone');
    if (!email && !phone) {
      throw new BadRequestException('PAYMENT_ACCOUNT.ZELLE_CONTACT_REQUIRED');
    }
    if (email) assertEmail(email);
    const holderName = requiredString(details, 'holderName');
    return {
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
      holderName,
    };
  }

  if (type === 'transferencia_usd') {
    const bankName = requiredString(details, 'bankName');
    const accountNumber = requiredString(details, 'accountNumber');
    const holderName = requiredString(details, 'holderName');
    const routingNumber = optionalString(details, 'routingNumber');
    const iban = optionalString(details, 'iban');
    const notes = optionalString(details, 'notes');
    return {
      bankName,
      accountNumber,
      holderName,
      ...(routingNumber ? { routingNumber } : {}),
      ...(iban ? { iban } : {}),
      ...(notes ? { notes } : {}),
    };
  }

  if (type === 'transferencia_ves') {
    const bankId = requiredString(details, 'bankId');
    assertBankId(bankId);
    const accountNumber = requiredString(details, 'accountNumber').replace(
      /\s/g,
      '',
    );
    if (!ACCOUNT_VES_RE.test(accountNumber)) {
      throw new BadRequestException('PAYMENT_ACCOUNT.INVALID_ACCOUNT_NUMBER');
    }
    const idNumber = requiredString(details, 'idNumber');
    assertIdNumber(idNumber);
    const holderName = requiredString(details, 'holderName');
    return { bankId, accountNumber, idNumber, holderName };
  }

  if (type === 'binance_pay') {
    const payId = optionalString(details, 'payId');
    const email = optionalString(details, 'email');
    if (!payId && !email) {
      throw new BadRequestException('PAYMENT_ACCOUNT.BINANCE_ID_REQUIRED');
    }
    if (email) assertEmail(email);
    const holderName = requiredString(details, 'holderName');
    return {
      ...(payId ? { payId } : {}),
      ...(email ? { email } : {}),
      holderName,
    };
  }

  const label = requiredString(details, 'label');
  const instructions = requiredString(details, 'instructions');
  return { label, instructions };
}

export function resolveCurrency(
  type: PaymentAccountType,
  currency?: string,
): PaymentAccountCurrency {
  const fallback = defaultCurrencyForType(type);
  const value = currency ?? fallback;
  if (value !== 'VES' && value !== 'USD') {
    throw new BadRequestException('PAYMENT_ACCOUNT.INVALID_CURRENCY');
  }
  if (fallback && value !== fallback) {
    throw new BadRequestException('PAYMENT_ACCOUNT.CURRENCY_MISMATCH');
  }
  return value;
}
