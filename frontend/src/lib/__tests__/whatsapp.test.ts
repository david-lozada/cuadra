import { describe, expect, it } from 'vitest';
import {
  buildCxCReminderMessage,
  buildReceiptWhatsAppMessage,
  publicReceiptUrl,
  whatsappDigits,
  whatsappUrl,
} from '../whatsapp';

describe('whatsappDigits', () => {
  it('normalizes Venezuelan local numbers with a leading 0', () => {
    expect(whatsappDigits('0414-1234567')).toBe('584141234567');
  });

  it('keeps +58 numbers without the plus sign', () => {
    expect(whatsappDigits('+58412-1234567')).toBe('584121234567');
  });

  it('prefixes 10-digit Venezuelan mobiles that start with 4', () => {
    expect(whatsappDigits('4141234567')).toBe('584141234567');
  });

  it('keeps international numbers that already include a country code', () => {
    expect(whatsappDigits('+1 (415) 555-2671')).toBe('14155552671');
  });
});

describe('whatsappUrl', () => {
  it('builds a wa.me link with encoded text', () => {
    expect(whatsappUrl('04141234567', 'Hola Cuadra')).toBe(
      'https://wa.me/584141234567?text=Hola%20Cuadra',
    );
  });
});

describe('WhatsApp message formatting', () => {
  it('builds a receipt message with store, code, totals and public URL', () => {
    const message = buildReceiptWhatsAppMessage({
      storeName: 'Bodega Centro',
      saleCode: '00042',
      totalUsd: '$2.32',
      totalBs: 'Bs. 116,00',
      receiptUrl: 'https://app.cuadra.test/r/?token=abc',
      locale: 'es',
    });
    expect(message).toContain('Bodega Centro');
    expect(message).toContain('00042');
    expect(message).toContain('$2.32');
    expect(message).toContain('Bs. 116,00');
    expect(message).toContain('https://app.cuadra.test/r/?token=abc');
  });

  it('builds a CxC reminder with USD, Bs, due date and Pago Móvil', () => {
    const message = buildCxCReminderMessage({
      customerName: 'Ana Pérez',
      storeName: 'Bodega Centro',
      documentCode: '00042',
      balanceUsd: '$20.00',
      balanceBs: 'Bs. 2.249,00',
      dueDate: '20/12/2026',
      pagoMovil: {
        bank: 'Banesco',
        phone: '04141234567',
        idNumber: 'J-12345678-9',
      },
      locale: 'es',
    });
    expect(message).toContain('Ana Pérez');
    expect(message).toContain('Bodega Centro');
    expect(message).toContain('00042');
    expect(message).toContain('$20.00');
    expect(message).toContain('Bs. 2.249,00');
    expect(message).toContain('20/12/2026');
    expect(message).toContain('Banesco');
    expect(message).toContain('04141234567');
    expect(message).toContain('J-12345678-9');
  });

  it('builds a public receipt URL with a query token for static export', () => {
    expect(publicReceiptUrl('tok_123', 'https://app.cuadra.test')).toBe(
      'https://app.cuadra.test/r/?token=tok_123',
    );
  });
});
