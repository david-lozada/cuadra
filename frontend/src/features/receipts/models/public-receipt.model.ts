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
