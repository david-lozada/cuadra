export const CASHEA_LEVELS = [1, 2, 3, 4, 5, 6] as const;
export type CasheaLevel = (typeof CASHEA_LEVELS)[number];
export type CasheaLine = 'principal' | 'cotidiana';

export function defaultDownPaymentPercent(level: number): number {
  if (level === 1) return 60;
  if (level === 2) return 50;
  return 40;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function financedAmountFromDownPayment(
  total: number,
  downPaymentPercent: number,
): number {
  const pct = Math.min(100, Math.max(0, downPaymentPercent));
  return roundMoney(total * (1 - pct / 100));
}

export function downPaymentAmount(
  total: number,
  downPaymentPercent: number,
): number {
  return roundMoney(total - financedAmountFromDownPayment(total, downPaymentPercent));
}

export function financedAmountFromCustomDownPayment(
  total: number,
  customDownPayment: number,
): number {
  return roundMoney(Math.max(0, total - customDownPayment));
}
