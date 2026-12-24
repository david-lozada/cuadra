export const FISCAL_BOOK_TYPES = [
  'fiscal_sales_book',
  'fiscal_purchases_book',
  'fiscal_igtf_summary',
] as const;

export type FiscalBookType = (typeof FISCAL_BOOK_TYPES)[number];

export function isFiscalBookType(type: string): type is FiscalBookType {
  return (FISCAL_BOOK_TYPES as readonly string[]).includes(type);
}

export const FISCAL_SALES_BOOK_COLUMNS = [
  'date',
  'document_number',
  'control_number',
  'customer_rif',
  'customer_name',
  'transaction_type',
  'total_bs',
  'total_usd',
  'exempt_bs',
  'taxable_base_bs',
  'iva_rate',
  'iva_bs',
  'iva_withheld_bs',
  'igtf_base_usd',
  'igtf_base_bs',
  'igtf_usd',
  'igtf_bs',
] as const;

export const FISCAL_PURCHASES_BOOK_COLUMNS = [
  'date',
  'invoice_number',
  'control_number',
  'supplier_rif',
  'supplier_name',
  'total_bs',
  'total_usd',
  'exempt_bs',
  'taxable_base_bs',
  'iva_rate',
  'iva_credit_bs',
  'iva_withheld_bs',
] as const;

export const FISCAL_IGTF_COLUMNS = [
  'date',
  'document_number',
  'payment_method_label',
  'currency',
  'amount_usd',
  'amount_bs',
  'igtf_base_usd',
  'igtf_base_bs',
  'igtf_usd',
  'igtf_bs',
] as const;

export function fiscalExportColumns(
  type: string,
  t: (key: string) => string,
): { key: string; label: string }[] {
  const keys =
    type === 'fiscal_sales_book'
      ? FISCAL_SALES_BOOK_COLUMNS
      : type === 'fiscal_purchases_book'
        ? FISCAL_PURCHASES_BOOK_COLUMNS
        : type === 'fiscal_igtf_summary'
          ? FISCAL_IGTF_COLUMNS
          : [];
  return keys.map((key) => ({ key, label: t(`reports.fields.${camelField(key)}`) }));
}

function camelField(key: string): string {
  const map: Record<string, string> = {
    date: 'date',
    document_number: 'documentNumber',
    control_number: 'invoiceControlNumber',
    customer_rif: 'rif',
    customer_name: 'customer',
    transaction_type: 'transactionType',
    total_bs: 'totalBs',
    total_usd: 'totalUsd',
    exempt_bs: 'exemptBs',
    taxable_base_bs: 'taxableBase',
    iva_rate: 'taxRate',
    iva_bs: 'ivaDebit',
    iva_withheld_bs: 'ivaWithheld',
    igtf_base_usd: 'igtfBaseUsd',
    igtf_base_bs: 'igtfBaseBs',
    igtf_usd: 'igtfUsd',
    igtf_bs: 'igtfBs',
    invoice_number: 'invoiceNumber',
    supplier_rif: 'rif',
    supplier_name: 'supplier',
    iva_credit_bs: 'ivaCredit',
    payment_method_label: 'paymentMethod',
    currency: 'currency',
    amount_usd: 'amountUsd',
    amount_bs: 'amountBs',
  };
  return map[key] ?? key;
}

export function sumField(rows: Record<string, unknown>[], key: string): number {
  return rows.reduce((sum, row) => sum + (Number(row[key]) || 0), 0);
}
