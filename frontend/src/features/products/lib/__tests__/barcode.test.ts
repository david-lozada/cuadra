import { describe, expect, it } from 'vitest';
import {
  canEncodeBarcode,
  detectBarcodeFormat,
  ean13CheckDigit,
  isValidEan13,
} from '@/features/products/lib/barcode';

describe('barcode helpers', () => {
  it('detects a valid EAN-13 and falls back to CODE128 otherwise', () => {
    expect(ean13CheckDigit('590123412345')).toBe('7');
    expect(isValidEan13('5901234123457')).toBe(true);
    expect(detectBarcodeFormat('5901234123457')).toBe('EAN13');
    expect(detectBarcodeFormat('PROD-001')).toBe('CODE128');
    expect(detectBarcodeFormat('12345670')).toBe('CODE128');
    expect(detectBarcodeFormat('5901234123450')).toBe('CODE128');
  });

  it('rejects empty or unencodable values', () => {
    expect(canEncodeBarcode('')).toBe(false);
    expect(canEncodeBarcode('   ')).toBe(false);
    expect(canEncodeBarcode('PROD-001')).toBe(true);
    expect(canEncodeBarcode('5901234123457')).toBe(true);
  });
});
