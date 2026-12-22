import { describe, expect, it } from 'vitest';
import { whatsappDigits, whatsappUrl } from '../lib/reminder';

describe('whatsapp reminder helpers', () => {
  it('normalizes Venezuelan local numbers to country code 58', () => {
    expect(whatsappDigits('0412-555-0101')).toBe('584125550101');
    expect(whatsappDigits('584125550101')).toBe('584125550101');
  });

  it('builds a wa.me URL with the normalized number', () => {
    expect(whatsappUrl('04125550101', 'hola')).toContain('https://wa.me/584125550101?text=');
  });
});
