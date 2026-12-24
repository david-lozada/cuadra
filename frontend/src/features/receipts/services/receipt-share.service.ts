import apiClient from '@/lib/api/api-client';
import { env } from '@/config/env';
import type { PublicReceipt } from '../models/public-receipt.model';

export async function requestSaleShareToken(saleId: string): Promise<string> {
  const response = await apiClient.post<{ data: { publicToken: string } }>(
    `/sales/${saleId}/share-token`,
  );
  return response.data.data.publicToken;
}

export async function fetchPublicReceipt(token: string): Promise<PublicReceipt> {
  const response = await fetch(
    `${env.NEXT_PUBLIC_API_URL}/public/receipts/${encodeURIComponent(token)}`,
    { headers: { Accept: 'application/json' } },
  );
  if (!response.ok) {
    throw new Error('RECEIPT_NOT_FOUND');
  }
  const body = (await response.json()) as { data: PublicReceipt };
  return body.data;
}
