import type { Product } from '@/features/products/models/product.model';

export const DEFAULT_MIN_STOCK = 5;
export const DEFAULT_MARGIN = 20;
export const PRODUCTS_PAGE_SIZE = 12;

export type ProductStatusFilter = 'all' | 'active' | 'inactive' | 'low';

export function productStock(product: Product): number {
  return product.stock ?? 0;
}

export function productMinStock(product: Product): number {
  return product.minStock ?? DEFAULT_MIN_STOCK;
}

export function productMargin(product: Product): number {
  return product.margin ?? DEFAULT_MARGIN;
}

export function computePvpUsd(baseCost: number, margin: number): number {
  return baseCost * (1 + margin / 100);
}

export function computePvpVes(pvpUsd: number, bcvRate: number): number | null {
  return bcvRate > 0 ? pvpUsd * bcvRate : null;
}

export function productPvpUsd(product: Product, bcvRate = 0): number {
  if (product.dollarPrice != null && product.dollarPrice > 0) return product.dollarPrice;
  if (product.baseCost != null && product.baseCost > 0) {
    return computePvpUsd(product.baseCost, productMargin(product));
  }
  if (bcvRate > 0 && (product.price ?? 0) > 0) return (product.price ?? 0) / bcvRate;
  return 0;
}

export function productPvpVes(product: Product, bcvRate: number): number {
  const usd = productPvpUsd(product, bcvRate);
  if (bcvRate > 0 && usd > 0) return computePvpVes(usd, bcvRate) ?? (product.price ?? 0);
  return product.price ?? 0;
}

export function productCostUsd(product: Product): number {
  return product.baseCost ?? 0;
}

export function isLowStock(product: Product): boolean {
  return productStock(product) <= productMinStock(product);
}

export function stockTone(product: Product): 'out' | 'low' | 'ok' {
  const stock = productStock(product);
  if (stock <= 0) return 'out';
  if (stock <= productMinStock(product)) return 'low';
  return 'ok';
}

export function matchesProductFilters(
  product: Product,
  search: string,
  categoryId: string,
  status: ProductStatusFilter,
): boolean {
  if (categoryId !== 'all' && product.idCategory !== categoryId) return false;
  if (status === 'active' && !product.available) return false;
  if (status === 'inactive' && product.available) return false;
  if (status === 'low' && !isLowStock(product)) return false;
  const q = search.trim().toLowerCase();
  if (!q) return true;
  const haystack = `${product.name} ${product.code} ${product.brand?.name ?? ''} ${product.category?.name ?? ''}`.toLowerCase();
  return haystack.includes(q);
}

export function catalogKpis(products: Product[]) {
  const total = products.length;
  const active = products.filter((p) => p.available).length;
  const inactive = total - active;
  const categoryIds = new Set<string>();
  const margins: number[] = [];
  for (const product of products) {
    if (product.idCategory) categoryIds.add(product.idCategory);
    if (!product.available) continue;
    const margin = productMargin(product);
    if (Number.isFinite(margin)) margins.push(margin);
  }
  const avgMargin = margins.length === 0 ? 0 : margins.reduce((sum, value) => sum + value, 0) / margins.length;
  const lowStock = products.filter((p) => p.available && isLowStock(p)).length;
  return {
    total,
    active,
    inactive,
    categoryCount: categoryIds.size,
    avgMargin,
    lowStock,
  };
}

export function formatUsd(amount: number, locale: string): string {
  const tag = locale === 'en' ? 'en-US' : 'es-VE';
  return `$ ${amount.toLocaleString(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatVes(amount: number, locale: string): string {
  const tag = locale === 'en' ? 'en-US' : 'es-VE';
  return `Bs. ${amount.toLocaleString(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatMargin(amount: number, locale: string): string {
  const tag = locale === 'en' ? 'en-US' : 'es-VE';
  return `${amount.toLocaleString(tag, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

export function exclusiveTaxAmount(price: number, taxPercent: number): number {
  if (taxPercent <= 0 || price <= 0) return 0;
  return price * (taxPercent / 100);
}

export function priceWithExclusiveTax(price: number, taxPercent: number): number {
  return price + exclusiveTaxAmount(price, taxPercent);
}
