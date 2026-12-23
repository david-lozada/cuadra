export type BillingIssuer = {
  name: string;
  taxId: string | null;
  address: string | null;
  email: string | null;
};

const DEFAULT_ISSUER: BillingIssuer = {
  name: 'Cuadra',
  taxId: null,
  address: 'Venezuela',
  email: 'billing@cuadra.app',
};

export function resolveBillingIssuer(
  env: NodeJS.ProcessEnv = process.env,
): BillingIssuer {
  return {
    name: env.BILLING_ISSUER_NAME?.trim() || DEFAULT_ISSUER.name,
    taxId: env.BILLING_ISSUER_TAX_ID?.trim() || DEFAULT_ISSUER.taxId,
    address: env.BILLING_ISSUER_ADDRESS?.trim() || DEFAULT_ISSUER.address,
    email: env.BILLING_ISSUER_EMAIL?.trim() || DEFAULT_ISSUER.email,
  };
}

export const COMMERCIAL_RECEIPT_NOTICE =
  'Comprobante comercial de pago de suscripción — Documento no fiscal';

export const INVOICE_DOCUMENT_TYPE = {
  COMMERCIAL_RECEIPT: 'COMMERCIAL_RECEIPT',
  SENIAT_FISCAL_INVOICE: 'SENIAT_FISCAL_INVOICE',
} as const;

export const INVOICE_STATUS = {
  ISSUED: 'ISSUED',
  VOID: 'VOID',
} as const;

export function invoiceCounterKey(year: number): string {
  return `subscription_invoice:${year}`;
}

export function formatInvoiceNumber(year: number, sequence: number): string {
  return `CUAD-${year}-${String(sequence).padStart(6, '0')}`;
}

export function usdToCents(amountUsd: unknown): number {
  const value = Number(amountUsd);
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100);
}
