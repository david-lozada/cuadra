'use client';

import { useQuery } from '@tanstack/react-query';
import apiClient from '@/lib/api/api-client';
import { fetchAllPages, type PageResult } from '@/features/finances/lib/pagination';

export interface CustomerSaleActivity {
  id: string;
  code: string | null;
  amount: number;
  date: string | null;
}

interface SaleRow {
  id: string;
  code?: string | null;
  amount?: number;
  total?: number;
  date?: string | null;
  createdAt?: string;
  idCustomer?: string | null;
  customer?: { id?: string } | null;
}

function readPage(payload: { data: SaleRow[]; meta?: { total?: number; page?: number; limit?: number } }, page: number, limit: number): PageResult<SaleRow> {
  return {
    data: payload.data ?? [],
    total: payload.meta?.total ?? payload.data?.length ?? 0,
    page: payload.meta?.page ?? page,
    limit: payload.meta?.limit ?? limit,
  };
}

export function useCustomerActivity(customerId: string | null) {
  return useQuery({
    queryKey: ['directory', 'customer-activity', customerId],
    enabled: Boolean(customerId),
    retry: false,
    queryFn: async () => {
      const from = new Date();
      from.setDate(from.getDate() - 90);
      const sales = await fetchAllPages(async (page, limit) => {
        const response = await apiClient.get('/sales', {
          params: { page, limit, from: from.toISOString() },
        });
        return readPage(response.data, page, limit);
      });
      const mine = sales.filter((sale) => sale.idCustomer === customerId || sale.customer?.id === customerId);
      const items: CustomerSaleActivity[] = mine.map((sale) => ({
        id: sale.id,
        code: sale.code ?? null,
        amount: Number(sale.amount ?? sale.total ?? 0),
        date: sale.date ?? sale.createdAt ?? null,
      }));
      const total = items.reduce((sum, item) => sum + item.amount, 0);
      return { items, total, count: items.length };
    },
  });
}
