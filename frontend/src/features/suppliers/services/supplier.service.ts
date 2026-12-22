import apiClient from '@/lib/api/api-client';
import { fetchAllPages, type PageResult } from '@/features/finances/lib/pagination';
import { Supplier, CreateSupplierRequest, UpdateSupplierRequest } from '../models/supplier.model';

function readPage(
  payload: { data: Supplier[]; meta?: { total?: number; page?: number; limit?: number } },
  page: number,
  limit: number,
): PageResult<Supplier> {
  const data = payload.data ?? [];
  return {
    data,
    total: payload.meta?.total ?? data.length,
    page: payload.meta?.page ?? page,
    limit: payload.meta?.limit ?? limit,
  };
}

export const supplierService = {
  async getPage(page = 1, limit = 100, includeInactive = false): Promise<PageResult<Supplier>> {
    const response = await apiClient.get('/suppliers', {
      params: { page, limit, ...(includeInactive ? { isActive: 'all' } : {}) },
    });
    return readPage(response.data, page, limit);
  },

  async getAll(includeInactive = false): Promise<Supplier[]> {
    return fetchAllPages((page, limit) => this.getPage(page, limit, includeInactive));
  },

  async getById(id: string): Promise<Supplier> {
    const response = await apiClient.get(`/suppliers/${id}`);
    return response.data.data;
  },

  async create(data: CreateSupplierRequest): Promise<Supplier> {
    const response = await apiClient.post('/suppliers', data);
    return response.data.data;
  },

  async update(id: string, data: UpdateSupplierRequest): Promise<Supplier> {
    const response = await apiClient.patch(`/suppliers/${id}`, data);
    return response.data.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/suppliers/${id}`);
  },
};
