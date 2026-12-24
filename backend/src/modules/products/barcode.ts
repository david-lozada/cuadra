import { randomInt } from 'crypto';

export const INTERNAL_EAN_PREFIX = '200';
export const BARCODE_GENERATE_MAX_ATTEMPTS = 25;

export function ean13CheckDigit(body12: string): string {
  if (!/^\d{12}$/.test(body12)) {
    throw new Error('EAN-13 body must be 12 digits');
  }
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    const digit = Number(body12[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  return String((10 - (sum % 10)) % 10);
}

export function isValidEan13(value: string): boolean {
  if (!/^\d{13}$/.test(value)) return false;
  return ean13CheckDigit(value.slice(0, 12)) === value[12];
}

export function buildInternalEan13(nineDigits: string): string {
  if (!/^\d{9}$/.test(nineDigits)) {
    throw new Error('Internal EAN-13 suffix must be 9 digits');
  }
  const body = `${INTERNAL_EAN_PREFIX}${nineDigits}`;
  return `${body}${ean13CheckDigit(body)}`;
}

export function randomNineDigits(): string {
  let digits = '';
  for (let i = 0; i < 9; i += 1) {
    digits += String(randomInt(0, 10));
  }
  return digits;
}

export function normalizeProductCode(code: string): string {
  return code.trim();
}
