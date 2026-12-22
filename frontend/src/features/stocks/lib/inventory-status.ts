import type { Product } from '@/features/products/models/product.model';

export const DEFAULT_MIN_STOCK = 5;

export type InventoryStatus = 'out' | 'low' | 'available';
export type InventoryFilter = 'all' | 'low' | 'out' | 'available';
export type InventorySort = 'status' | 'name' | 'stock' | 'price';

export function productStock(product: Product): number {
  return product.stock ?? 0;
}

export function productMinStock(product: Product): number {
  return product.minStock ?? DEFAULT_MIN_STOCK;
}

export function inventoryStatus(product: Product): InventoryStatus {
  const stock = productStock(product);
  if (stock <= 0) return 'out';
  if (stock <= productMinStock(product)) return 'low';
  return 'available';
}

export function stockBarPercent(product: Product): number {
  const stock = productStock(product);
  if (stock <= 0) return 0;
  const capacity = Math.max(stock, productMinStock(product) * 3, 1);
  return Math.min(100, (stock / capacity) * 100);
}

export function inventoryValueVes(products: Product[]): number {
  return products.reduce((sum, product) => sum + productStock(product) * (product.price ?? 0), 0);
}

export function matchesInventoryFilter(product: Product, filter: InventoryFilter): boolean {
  if (filter === 'all') return true;
  return inventoryStatus(product) === filter;
}

const STATUS_ORDER: Record<InventoryStatus, number> = { out: 0, low: 1, available: 2 };

export function sortInventory(products: Product[], sort: InventorySort): Product[] {
  const copy = [...products];
  copy.sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name, 'es');
    if (sort === 'stock') return productStock(a) - productStock(b);
    if (sort === 'price') return (a.price ?? 0) - (b.price ?? 0);
    const statusDiff = STATUS_ORDER[inventoryStatus(a)] - STATUS_ORDER[inventoryStatus(b)];
    if (statusDiff !== 0) return statusDiff;
    return a.name.localeCompare(b.name, 'es');
  });
  return copy;
}

export function formatVes(amount: number, locale: string): string {
  const tag = locale === 'en' ? 'en-US' : 'es-VE';
  return `Bs. ${amount.toLocaleString(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatUsd(amount: number, locale: string): string {
  const tag = locale === 'en' ? 'en-US' : 'es-VE';
  return `$ ${amount.toLocaleString(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function usdReference(product: Product, bcvRate: number): number {
  if (product.dollarPrice != null && product.dollarPrice > 0) return product.dollarPrice;
  if (bcvRate > 0) return (product.price ?? 0) / bcvRate;
  if (product.baseCost != null) return product.baseCost * (1 + (product.margin ?? 20) / 100);
  return 0;
}

export function costVes(product: Product, bcvRate: number): number {
  if (product.baseCost == null) return 0;
  return bcvRate > 0 ? product.baseCost * bcvRate : product.baseCost;
}

export function marginPercent(saleVes: number, costVesAmount: number): number {
  if (costVesAmount <= 0) return 0;
  return ((saleVes - costVesAmount) / costVesAmount) * 100;
}

export function exclusiveTaxVes(priceVes: number, taxPercent: number): number {
  if (taxPercent <= 0 || priceVes <= 0) return 0;
  return priceVes * (taxPercent / 100);
}

export function priceWithExclusiveTaxVes(priceVes: number, taxPercent: number): number {
  return priceVes + exclusiveTaxVes(priceVes, taxPercent);
}
