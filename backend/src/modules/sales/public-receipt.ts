import { randomBytes } from 'crypto';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{22,64}$/;

export function generatePublicReceiptToken(): string {
  return randomBytes(24).toString('base64url');
}

export function isPublicReceiptToken(token: string): boolean {
  return TOKEN_PATTERN.test(token);
}

function toNumber(value: unknown): number {
  if (value == null) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export interface PublicReceiptItem {
  name: string;
  quantity: number;
  unitPrice: number;
  unitPriceUsd: number;
  subtotal: number;
  subtotalUsd: number;
}

export interface PublicReceiptPayment {
  method: number;
  amount: number;
  currency: string;
}

export interface PublicReceipt {
  storeName: string;
  taxId: string | null;
  saleCode: string | null;
  date: string | null;
  customerName: string | null;
  items: PublicReceiptItem[];
  subtotal: number;
  subtotalUsd: number;
  tax: number;
  taxUsd: number;
  withholding: number;
  withholdingUsd: number;
  total: number;
  totalUsd: number;
  exchangeRate: number;
  payments: PublicReceiptPayment[];
}

export interface PublicReceiptSource {
  status?: string | null;
  code?: string | null;
  date?: Date | string | null;
  amount?: unknown;
  amountUsd?: unknown;
  totalTax?: unknown;
  totalTaxUsd?: unknown;
  withholdingAmount?: unknown;
  withholdingAmountUsd?: unknown;
  exchangeRate?: number | null;
  organization?: {
    name?: string | null;
    fiscalName?: string | null;
    taxId?: string | null;
  } | null;
  company?: { name?: string | null; taxId?: string | null } | null;
  customer?:
    | ({
        firstName?: string | null;
        lastName?: string | null;
      } & Record<string, unknown>)
    | null;
  details?: Array<
    {
      quantity?: number | null;
      unitPrice?: unknown;
      unitPriceUsd?: unknown;
      subtotal?: unknown;
      subtotalUsd?: unknown;
      product?: ({ name?: string | null } & Record<string, unknown>) | null;
    } & Record<string, unknown>
  >;
  payments?: Array<
    {
      method?: number | null;
      amount?: unknown;
      currency?: string | null;
    } & Record<string, unknown>
  >;
}

export function toPublicReceipt(sale: PublicReceiptSource): PublicReceipt {
  const subtotal = toNumber(sale.amount);
  const subtotalUsd = toNumber(sale.amountUsd);
  const tax = toNumber(sale.totalTax);
  const taxUsd = toNumber(sale.totalTaxUsd);
  const withholding = toNumber(sale.withholdingAmount);
  const withholdingUsd = toNumber(sale.withholdingAmountUsd);
  const storeName =
    sale.company?.name?.trim() ||
    sale.organization?.fiscalName?.trim() ||
    sale.organization?.name?.trim() ||
    'Cuadra';
  const taxId =
    sale.company?.taxId?.trim() || sale.organization?.taxId?.trim() || null;
  const customerName = sale.customer
    ? `${sale.customer.firstName ?? ''} ${sale.customer.lastName ?? ''}`.trim() ||
      null
    : null;
  const date =
    sale.date instanceof Date
      ? sale.date.toISOString()
      : sale.date
        ? new Date(sale.date).toISOString()
        : null;

  return {
    storeName,
    taxId: taxId || null,
    saleCode: sale.code ?? null,
    date,
    customerName,
    items: (sale.details ?? []).map((item) => ({
      name: item.product?.name?.trim() || '—',
      quantity: item.quantity ?? 0,
      unitPrice: toNumber(item.unitPrice),
      unitPriceUsd: toNumber(item.unitPriceUsd),
      subtotal: toNumber(item.subtotal),
      subtotalUsd: toNumber(item.subtotalUsd),
    })),
    subtotal,
    subtotalUsd,
    tax,
    taxUsd,
    withholding,
    withholdingUsd,
    total: Math.round((subtotal + tax - withholding) * 10000) / 10000,
    totalUsd:
      Math.round((subtotalUsd + taxUsd - withholdingUsd) * 10000) / 10000,
    exchangeRate: sale.exchangeRate ?? 0,
    payments: (sale.payments ?? []).map((payment) => ({
      method: payment.method ?? 0,
      amount: toNumber(payment.amount),
      currency: payment.currency ?? 'VES',
    })),
  };
}
