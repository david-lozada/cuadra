import type { Product } from '@/features/products/models/product.model';
import {
  formatUsd,
  formatVes,
  productPvpUsd,
  productPvpVes,
} from '@/features/products/lib/product-catalog';

export type LabelPaperFormat = 'thermal-50x25' | 'thermal-58x40' | 'sheet-3x8';
export type LabelPriceMode = 'usd' | 'ves' | 'both' | 'none';

export interface LabelProduct {
  id: string;
  code: string;
  name: string;
  price: number;
  dollarPrice?: number | null;
  baseCost?: number | null;
  margin?: number | null;
}

export interface LabelCopyMap {
  [productId: string]: number;
}

export const LABEL_COPY_MIN = 1;
export const LABEL_COPY_MAX = 100;

export function clampLabelCopies(value: number): number {
  if (!Number.isFinite(value)) return LABEL_COPY_MIN;
  return Math.min(LABEL_COPY_MAX, Math.max(LABEL_COPY_MIN, Math.round(value)));
}

export function labelProductFromProduct(product: Product): LabelProduct {
  return {
    id: product.id,
    code: product.code,
    name: product.name,
    price: product.price,
    dollarPrice: product.dollarPrice,
    baseCost: product.baseCost,
    margin: product.margin,
  };
}

export interface LabelJob {
  key: string;
  product: LabelProduct;
}

export function expandLabelJobs(products: LabelProduct[], copies: LabelCopyMap): LabelJob[] {
  const jobs: LabelJob[] = [];
  for (const product of products) {
    const count = clampLabelCopies(copies[product.id] ?? 1);
    for (let copyIndex = 1; copyIndex <= count; copyIndex += 1) {
      jobs.push({ key: `${product.id}-copy-${copyIndex}`, product });
    }
  }
  return jobs;
}

export function totalLabelCount(products: LabelProduct[], copies: LabelCopyMap): number {
  return products.reduce((sum, product) => sum + clampLabelCopies(copies[product.id] ?? 1), 0);
}

export function formatLabelPrice(
  product: LabelProduct,
  mode: LabelPriceMode,
  locale: string,
  bcvRate: number,
): string | null {
  if (mode === 'none') return null;
  const asProduct = product as Product;
  const usd = formatUsd(productPvpUsd(asProduct, bcvRate), locale);
  const ves = formatVes(productPvpVes(asProduct, bcvRate), locale);
  if (mode === 'usd') return usd;
  if (mode === 'ves') return ves;
  return `${usd} / ${ves}`;
}

export function paperFormatSize(format: LabelPaperFormat): { widthMm: number; heightMm: number } {
  if (format === 'thermal-58x40') return { widthMm: 58, heightMm: 40 };
  if (format === 'sheet-3x8') return { widthMm: 63.5, heightMm: 33.9 };
  return { widthMm: 50, heightMm: 25 };
}
