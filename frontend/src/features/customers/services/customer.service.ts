import apiClient from '@/lib/api/api-client';
import { fetchAllPages, type PageResult } from '@/features/finances/lib/pagination';
import {
  Customer,
  CreateCustomerRequest,
  UpdateCustomerRequest,
  customerSchema,
} from '../models/customer.model';

function readPage(
  payload: { data: unknown; meta?: { total?: number; page?: number; limit?: number } },
  page: number,
  limit: number,
): PageResult<Customer> {
  const data = customerSchema.array().parse(payload.data ?? []);
  return {
    data,
    total: payload.meta?.total ?? data.length,
    page: payload.meta?.page ?? page,
    limit: payload.meta?.limit ?? limit,
  };
}

export const customerService = {
  async getPage(page = 1, limit = 100, includeInactive = false): Promise<PageResult<Customer>> {
    const response = await apiClient.get('/customers', {
      params: { page, limit, ...(includeInactive ? { isActive: 'all' } : {}) },
    });
    return readPage(response.data, page, limit);
  },

  async getAll(includeInactive = false): Promise<Customer[]> {
    return fetchAllPages((page, limit) => this.getPage(page, limit, includeInactive));
  },

  async getById(id: string): Promise<Customer> {
    const response = await apiClient.get(`/customers/${id}`);
    return customerSchema.parse(response.data.data);
  },

  async create(data: CreateCustomerRequest): Promise<Customer> {
    const response = await apiClient.post('/customers', data);
    return customerSchema.parse(response.data.data);
  },

  async update(id: string, data: UpdateCustomerRequest): Promise<Customer> {
    const response = await apiClient.patch(`/customers/${id}`, data);
    return customerSchema.parse(response.data.data);
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/customers/${id}`);
  },
};
