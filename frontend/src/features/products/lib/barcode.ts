export type BarcodeFormat = 'EAN13' | 'CODE128';

export function ean13CheckDigit(body12: string): string | null {
  if (!/^\d{12}$/.test(body12)) return null;
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    const digit = Number(body12[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  return String((10 - (sum % 10)) % 10);
}

export function isValidEan13(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\d{13}$/.test(trimmed)) return false;
  return ean13CheckDigit(trimmed.slice(0, 12)) === trimmed[12];
}

export function detectBarcodeFormat(value: string): BarcodeFormat {
  return isValidEan13(value) ? 'EAN13' : 'CODE128';
}

export function canEncodeBarcode(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (detectBarcodeFormat(trimmed) === 'EAN13') return true;
  return /^[\x20-\x7E]+$/.test(trimmed);
}
