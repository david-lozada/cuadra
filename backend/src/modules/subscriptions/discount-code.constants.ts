export const DISCOUNT_TYPE = {
  PERCENTAGE: 'PERCENTAGE',
  FIXED_USD: 'FIXED_USD',
} as const;

export type DiscountType = (typeof DISCOUNT_TYPE)[keyof typeof DISCOUNT_TYPE];

export const DISCOUNT_DURATION = {
  ONCE: 'ONCE',
  REPEATING: 'REPEATING',
  FOREVER: 'FOREVER',
} as const;

export type DiscountDuration =
  (typeof DISCOUNT_DURATION)[keyof typeof DISCOUNT_DURATION];

export const DISCOUNT_REDEMPTION_STATUS = {
  RESERVED: 'RESERVED',
  APPLIED: 'APPLIED',
  RELEASED: 'RELEASED',
} as const;

export type DiscountRedemptionStatus =
  (typeof DISCOUNT_REDEMPTION_STATUS)[keyof typeof DISCOUNT_REDEMPTION_STATUS];

export const DISCOUNT_INVALID_MESSAGE = 'DISCOUNT.INVALID';

export function normalizeDiscountCode(code: string): string {
  return code.trim().toUpperCase();
}
