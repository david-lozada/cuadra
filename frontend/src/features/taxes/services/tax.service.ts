import { fetchAllPages } from '@/lib/api/fetch-all-pages';
import apiClient from '@/lib/api/api-client';
import { Tax, CreateTaxRequest, UpdateTaxRequest } from '../models/tax.model';

export const taxService = {
  async getAll(): Promise<Tax[]> {
    return fetchAllPages<Tax>('/taxes');
  },

  async getById(id: string): Promise<Tax> {
    const response = await apiClient.get(`/taxes/${id}`);
    return response.data.data;
  },

  async create(data: CreateTaxRequest): Promise<Tax> {
    const response = await apiClient.post('/taxes', data);
    return response.data.data;
  },

  async update(id: string, data: UpdateTaxRequest): Promise<Tax> {
    const response = await apiClient.patch(`/taxes/${id}`, data);
    return response.data.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/taxes/${id}`);
  },
};
