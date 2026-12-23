/** Mirrors POS PaymentMethod ints. */
export const PaymentMethod = {
  Cash: 1,
  PagoMovil: 2,
  Transfer: 3,
  Card: 4,
  Mixed: 5,
  Credit: 6,
  Cashea: 7,
} as const;

export type PaymentMethodValue =
  (typeof PaymentMethod)[keyof typeof PaymentMethod];

/** AR/AP open vs paid (schema status Int). */
export const ArApStatus = {
  Open: 0,
  Paid: 1,
} as const;

export const DEFAULT_DUE_DAYS = 30;

/** Paid when the remaining balance is at most 0.01. */
export function resolveArApStatus(
  amount: number,
  credit: number,
): (typeof ArApStatus)[keyof typeof ArApStatus] {
  return credit >= amount - 0.01 ? ArApStatus.Paid : ArApStatus.Open;
}
