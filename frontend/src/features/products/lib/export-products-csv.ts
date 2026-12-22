import type { Product } from '@/features/products/models/product.model';
import {
  productCostUsd,
  productMargin,
  productMinStock,
  productPvpUsd,
  productPvpVes,
  productStock,
} from '@/features/products/lib/product-catalog';

function csv(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportProductsCsv(products: Product[], bcvRate: number): void {
  const header = [
    'code',
    'name',
    'brand',
    'category',
    'costUsd',
    'pvpUsd',
    'pvpVes',
    'margin',
    'stock',
    'minStock',
    'available',
  ];
  const lines = [
    header.join(','),
    ...products.map((product) =>
      [
        csv(product.code),
        csv(product.name),
        csv(product.brand?.name ?? ''),
        csv(product.category?.name ?? ''),
        productCostUsd(product),
        productPvpUsd(product, bcvRate).toFixed(2),
        productPvpVes(product, bcvRate).toFixed(2),
        productMargin(product).toFixed(1),
        productStock(product),
        productMinStock(product),
        product.available ? 'true' : 'false',
      ].join(','),
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'productos.csv';
  link.click();
  URL.revokeObjectURL(url);
}
