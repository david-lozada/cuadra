export const DEFAULT_MIN_STOCK = 5;
export const LOW_STOCK_THRESHOLD = DEFAULT_MIN_STOCK;

export type StockTone = 'out' | 'low' | 'ok';

export function resolveProductPrices(
  product: { price: number; priceUsd?: number },
  exchangeRate: number,
): { unitPrice: number; unitPriceUsd: number } {
  const unitPriceUsd = product.priceUsd || (exchangeRate > 0 ? product.price / exchangeRate : 0);
  const unitPrice = exchangeRate > 0 && product.priceUsd ? unitPriceUsd * exchangeRate : product.price;
  return { unitPrice, unitPriceUsd };
}

export function formatBs(amount: number): string {
  return `Bs. ${amount.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatUsd(amount: number): string {
  return `$ ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function stockTone(stock: number, minStock = DEFAULT_MIN_STOCK): StockTone {
  if (stock <= 0) return 'out';
  if (stock <= (minStock ?? DEFAULT_MIN_STOCK)) return 'low';
  return 'ok';
}
