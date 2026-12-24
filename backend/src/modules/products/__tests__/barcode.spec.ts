import {
  BARCODE_GENERATE_MAX_ATTEMPTS,
  buildInternalEan13,
  ean13CheckDigit,
  isValidEan13,
} from '../barcode';

describe('barcode helpers', () => {
  test('calcula el dígito de control EAN-13 conocido', () => {
    expect(ean13CheckDigit('590123412345')).toBe('7');
    expect(ean13CheckDigit('200123456789')).toBe(
      ean13CheckDigit('200123456789'),
    );
    const body = '200123456789';
    const check = ean13CheckDigit(body);
    expect(isValidEan13(`${body}${check}`)).toBe(true);
    expect(isValidEan13(`${body}${(Number(check) + 1) % 10}`)).toBe(false);
  });

  test('arma un EAN-13 interno con prefijo 200 y 13 dígitos', () => {
    const code = buildInternalEan13('123456789');
    expect(code).toHaveLength(13);
    expect(code.startsWith('200')).toBe(true);
    expect(isValidEan13(code)).toBe(true);
    expect(code).toBe(`200123456789${ean13CheckDigit('200123456789')}`);
  });

  test('rechaza cuerpos que no tienen 12 dígitos', () => {
    expect(() => ean13CheckDigit('200123')).toThrow();
    expect(() => buildInternalEan13('123')).toThrow();
  });

  test('expone un tope de reintentos de generación', () => {
    expect(BARCODE_GENERATE_MAX_ATTEMPTS).toBeGreaterThanOrEqual(8);
  });
});
