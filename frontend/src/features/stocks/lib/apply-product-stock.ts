import { stockService } from '@/features/stocks/services/stock.service';

export async function applyProductStock(
  productId: string,
  nextStock: number,
  observation?: string,
): Promise<void> {
  const target = Math.max(0, Math.round(nextStock));
  await stockService.adjust({
    productId,
    newQuantity: target,
    observation: observation?.trim() || undefined,
  });
}
