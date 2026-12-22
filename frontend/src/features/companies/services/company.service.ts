import apiClient from '@/lib/api/api-client';
import { fetchAllPages, type PageResult } from '@/features/finances/lib/pagination';
import { Company, CreateCompanyRequest, UpdateCompanyRequest } from '../models/company.model';

function readPage(
  payload: { data: Company[]; meta?: { total?: number; page?: number; limit?: number } },
  page: number,
  limit: number,
): PageResult<Company> {
  const data = payload.data ?? [];
  return {
    data,
    total: payload.meta?.total ?? data.length,
    page: payload.meta?.page ?? page,
    limit: payload.meta?.limit ?? limit,
  };
}

export const companyService = {
  async getPage(page = 1, limit = 100): Promise<PageResult<Company>> {
    const response = await apiClient.get('/companies', { params: { page, limit } });
    return readPage(response.data, page, limit);
  },

  async getAll(): Promise<Company[]> {
    return fetchAllPages((page, limit) => this.getPage(page, limit));
  },

  async getMine(): Promise<Array<{ id: string; name: string; taxId: string; isDefault: boolean }>> {
    const response = await apiClient.get('/companies/my');
    return response.data.data ?? [];
  },

  async getById(id: string): Promise<Company> {
    const response = await apiClient.get(`/companies/${id}`);
    return response.data.data;
  },

  async create(data: CreateCompanyRequest): Promise<Company> {
    const response = await apiClient.post('/companies', data);
    return response.data.data;
  },

  async update(id: string, data: UpdateCompanyRequest): Promise<Company> {
    const response = await apiClient.patch(`/companies/${id}`, data);
    return response.data.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/companies/${id}`);
  },
};
