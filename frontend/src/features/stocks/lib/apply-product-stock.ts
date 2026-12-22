import { stockService } from '@/features/stocks/services/stock.service';
import type { Stock } from '@/features/stocks/models/stock.model';

export async function applyProductStock(
  productId: string,
  nextStock: number,
  stocks: Stock[],
): Promise<void> {
  const rows = stocks
    .filter((row) => row.idProduct === productId && row.available)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  const current = rows.reduce((sum, row) => sum + row.existence, 0);
  const target = Math.max(0, Math.round(nextStock));
  if (target === current) return;

  if (rows.length === 0) {
    await stockService.create({ idProduct: productId, existence: target });
    return;
  }

  let remaining = target - current;
  if (remaining > 0) {
    await stockService.update(rows[0].id, { existence: rows[0].existence + remaining });
    return;
  }

  for (const row of rows) {
    if (remaining === 0) break;
    const reducible = Math.min(row.existence, Math.abs(remaining));
    if (reducible <= 0) continue;
    await stockService.update(row.id, { existence: row.existence - reducible });
    remaining += reducible;
  }
}
