import { fetchAllPages } from '@/lib/api/fetch-all-pages';
import apiClient from '@/lib/api/api-client';
import {
  Category,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from '../models/category.model';

function normalize(category: Category): Category {
  return {
    ...category,
    productCount: category.productCount ?? category._count?.products ?? 0,
  };
}

export const categoryService = {
  async getAll(options?: { includeUnavailable?: boolean }): Promise<Category[]> {
    const rows = await fetchAllPages<Category>(
      '/categories',
      options?.includeUnavailable ? { includeUnavailable: true } : {},
    );
    return rows.map(normalize);
  },

  async getById(id: string): Promise<Category> {
    const response = await apiClient.get(`/categories/${id}`);
    return normalize(response.data.data);
  },

  async create(data: CreateCategoryRequest): Promise<Category> {
    const response = await apiClient.post('/categories', data);
    return normalize(response.data.data);
  },

  async update(id: string, data: UpdateCategoryRequest): Promise<Category> {
    const response = await apiClient.patch(`/categories/${id}`, data);
    return normalize(response.data.data);
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/categories/${id}`);
  },
};
