import apiClient from '@/lib/api/api-client';
import { fetchAllPages, type PageResult } from '@/features/finances/lib/pagination';
import type {
  CasheaReceivable,
  CasheaStatusFilter,
  SettleCasheaReceivableRequest,
} from '../models/cashea-receivable.model';

function readPage(
  payload: {
    data: CasheaReceivable[];
    meta?: { total?: number; page?: number; limit?: number };
  },
  page: number,
  limit: number,
): PageResult<CasheaReceivable> {
  return {
    data: payload.data ?? [],
    total: payload.meta?.total ?? payload.data?.length ?? 0,
    page: payload.meta?.page ?? page,
    limit: payload.meta?.limit ?? limit,
  };
}

export const casheaReceivableService = {
  async getPage(
    status: CasheaStatusFilter = 'pending',
    page = 1,
    limit = 100,
    from?: string,
    to?: string,
  ): Promise<PageResult<CasheaReceivable>> {
    const response = await apiClient.get('/cashea-receivables', {
      params: { status, page, limit, from, to },
    });
    return readPage(response.data, page, limit);
  },

  async getAll(
    status: CasheaStatusFilter = 'pending',
    from?: string,
    to?: string,
  ): Promise<CasheaReceivable[]> {
    return fetchAllPages((page, limit) => this.getPage(status, page, limit, from, to));
  },

  async settle(id: string, data: SettleCasheaReceivableRequest): Promise<CasheaReceivable> {
    const response = await apiClient.post(`/cashea-receivables/${id}/settle`, data);
    return response.data.data;
  },
};
