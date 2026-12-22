import type { Product } from '@/features/products/models/product.model';
import {
  inventoryStatus,
  productMinStock,
  productStock,
} from '@/features/stocks/lib/inventory-status';

function csv(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportInventoryCsv(products: Product[]): void {
  const header = ['name', 'code', 'category', 'stock', 'minStock', 'price', 'status'];
  const lines = [
    header.join(','),
    ...products.map((product) =>
      [
        csv(product.name),
        csv(product.code),
        csv(product.category?.name ?? ''),
        productStock(product),
        productMinStock(product),
        product.price ?? 0,
        inventoryStatus(product),
      ].join(','),
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'inventario.csv';
  link.click();
  URL.revokeObjectURL(url);
}
