import apiClient from '@/lib/api/api-client';
import { fetchAllPages, type PageResult } from '@/features/finances/lib/pagination';
import type {
  AccountsReceivable,
  ArStatusFilter,
  RegisterArPaymentRequest,
} from '../models/accounts-receivable.model';

function readPage(payload: {
  data: AccountsReceivable[];
  meta?: { total?: number; page?: number; limit?: number };
}, page: number, limit: number): PageResult<AccountsReceivable> {
  return {
    data: payload.data ?? [],
    total: payload.meta?.total ?? payload.data?.length ?? 0,
    page: payload.meta?.page ?? page,
    limit: payload.meta?.limit ?? limit,
  };
}

export const accountsReceivableService = {
  async getPage(
    status: ArStatusFilter = 'open',
    page = 1,
    limit = 100,
  ): Promise<PageResult<AccountsReceivable>> {
    const response = await apiClient.get('/accounts-receivable', {
      params: { status, page, limit },
    });
    return readPage(response.data, page, limit);
  },

  async getAll(status: ArStatusFilter = 'open'): Promise<AccountsReceivable[]> {
    return fetchAllPages((page, limit) => this.getPage(status, page, limit));
  },

  async getById(id: string): Promise<AccountsReceivable> {
    const response = await apiClient.get(`/accounts-receivable/${id}`);
    return response.data.data;
  },

  async registerPayment(
    id: string,
    data: RegisterArPaymentRequest,
  ): Promise<AccountsReceivable> {
    const response = await apiClient.post(`/accounts-receivable/${id}/payments`, data);
    return response.data.data;
  },
};
