export const PAYMENT_ACCOUNT_TYPES = [
  'pago_movil',
  'zelle',
  'transferencia_usd',
  'transferencia_ves',
  'binance_pay',
  'otro',
] as const;

export type PaymentAccountType = (typeof PAYMENT_ACCOUNT_TYPES)[number];
export type PaymentAccountCurrency = 'VES' | 'USD';

export interface PaymentAccount {
  id: string;
  organizationId: string;
  alias: string;
  type: PaymentAccountType;
  currency: PaymentAccountCurrency;
  details: Record<string, string>;
  isActive: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentAccountPayload {
  alias: string;
  type: PaymentAccountType;
  currency?: PaymentAccountCurrency;
  details: Record<string, string>;
  isActive?: boolean;
  isDefault?: boolean;
}

export function defaultCurrencyForType(
  type: PaymentAccountType,
): PaymentAccountCurrency {
  if (type === 'pago_movil' || type === 'transferencia_ves') return 'VES';
  if (type === 'otro') return 'USD';
  return 'USD';
}
