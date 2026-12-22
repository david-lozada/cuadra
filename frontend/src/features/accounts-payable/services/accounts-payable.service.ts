import apiClient from '@/lib/api/api-client';
import { fetchAllPages, type PageResult } from '@/features/finances/lib/pagination';
import type {
  AccountsPayable,
  ApStatusFilter,
  RegisterApPaymentRequest,
} from '../models/accounts-payable.model';

function readPage(payload: {
  data: AccountsPayable[];
  meta?: { total?: number; page?: number; limit?: number };
}, page: number, limit: number): PageResult<AccountsPayable> {
  return {
    data: payload.data ?? [],
    total: payload.meta?.total ?? payload.data?.length ?? 0,
    page: payload.meta?.page ?? page,
    limit: payload.meta?.limit ?? limit,
  };
}

export const accountsPayableService = {
  async getPage(
    status: ApStatusFilter = 'open',
    page = 1,
    limit = 100,
  ): Promise<PageResult<AccountsPayable>> {
    const response = await apiClient.get('/accounts-payable', {
      params: { status, page, limit },
    });
    return readPage(response.data, page, limit);
  },

  async getAll(status: ApStatusFilter = 'open'): Promise<AccountsPayable[]> {
    return fetchAllPages((page, limit) => this.getPage(status, page, limit));
  },

  async getById(id: string): Promise<AccountsPayable> {
    const response = await apiClient.get(`/accounts-payable/${id}`);
    return response.data.data;
  },

  async registerPayment(
    id: string,
    data: RegisterApPaymentRequest,
  ): Promise<AccountsPayable> {
    const response = await apiClient.post(`/accounts-payable/${id}/payments`, data);
    return response.data.data;
  },
};
