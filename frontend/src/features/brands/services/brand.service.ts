import { fetchAllPages } from '@/lib/api/fetch-all-pages';
import apiClient from '@/lib/api/api-client';
import { Brand, CreateBrandRequest, UpdateBrandRequest } from '../models/brand.model';

function normalize(brand: Brand): Brand {
  return {
    ...brand,
    productCount: brand.productCount ?? brand._count?.products ?? 0,
  };
}

export const brandService = {
  async getAll(options?: { includeUnavailable?: boolean }): Promise<Brand[]> {
    const rows = await fetchAllPages<Brand>(
      '/brands',
      options?.includeUnavailable ? { includeUnavailable: true } : {},
    );
    return rows.map(normalize);
  },

  async getById(id: string): Promise<Brand> {
    const response = await apiClient.get(`/brands/${id}`);
    return normalize(response.data.data);
  },

  async create(data: CreateBrandRequest): Promise<Brand> {
    const response = await apiClient.post('/brands', data);
    return normalize(response.data.data);
  },

  async update(id: string, data: UpdateBrandRequest): Promise<Brand> {
    const response = await apiClient.patch(`/brands/${id}`, data);
    return normalize(response.data.data);
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/brands/${id}`);
  },
};
