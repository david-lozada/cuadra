import { PaymentMethod, type SalePayment } from '../models/pos.model';

export type FastPayMethod = 'pagoMovil' | 'cashVes' | 'cashUsd' | 'card';

export function isCashMethod(method: FastPayMethod): boolean {
  return method === 'cashVes' || method === 'cashUsd';
}

export function parseAmount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = trimmed.includes(',')
    ? trimmed.replace(/\./g, '').replace(',', '.')
    : trimmed;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export function cashChange(received: number, due: number): number | null {
  if (received + 0.001 < due) return null;
  return Math.round((received - due) * 100) / 100;
}

export function buildFastCheckoutPayments(
  method: FastPayMethod,
  collectTotal: number,
  collectTotalUsd: number,
): SalePayment[] {
  if (method === 'pagoMovil') {
    return [{ method: PaymentMethod.PagoMovil, amount: collectTotal, currency: 'VES' }];
  }
  if (method === 'cashUsd') {
    return [{ method: PaymentMethod.Cash, amount: collectTotalUsd, currency: 'USD' }];
  }
  if (method === 'card') {
    return [{ method: PaymentMethod.Card, amount: collectTotal, currency: 'VES' }];
  }
  return [{ method: PaymentMethod.Cash, amount: collectTotal, currency: 'VES' }];
}
