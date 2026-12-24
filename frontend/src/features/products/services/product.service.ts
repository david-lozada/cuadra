import apiClient from '@/lib/api/api-client';
import { fetchAllPages } from '@/lib/api/fetch-all-pages';
import {
  Product,
  CreateProductRequest,
  UpdateProductRequest,
  productSchema,
} from '../models/product.model';

export const productService = {
  async getAll(options?: { includeUnavailable?: boolean }): Promise<Product[]> {
    const params: Record<string, string | number | boolean> = { includeStock: true };
    if (options?.includeUnavailable) params.includeUnavailable = true;
    const rows = await fetchAllPages<unknown>('/products', params);
    return productSchema.array().parse(rows);
  },

  async getById(id: string): Promise<Product> {
    const response = await apiClient.get(`/products/${id}`);
    return productSchema.parse(response.data.data);
  },

  async create(data: CreateProductRequest): Promise<Product> {
    const response = await apiClient.post('/products', data);
    return productSchema.parse(response.data.data);
  },

  async update(id: string, data: UpdateProductRequest): Promise<Product> {
    const response = await apiClient.patch(`/products/${id}`, data);
    return productSchema.parse(response.data.data);
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/products/${id}`);
  },

  async generateBarcode(): Promise<{ code: string; format: 'EAN13' }> {
    const response = await apiClient.get('/products/generate-barcode');
    return response.data.data as { code: string; format: 'EAN13' };
  },

  async bulkImport(payload: {
    rows: Array<{
      row: number;
      code?: string;
      name: string;
      costUsd?: number;
      dollarPrice: number;
      margin?: number;
      categoryName?: string;
      brandName?: string;
      minStock?: number;
      initialStock?: number;
      available?: boolean;
    }>;
    duplicateMode: 'skip' | 'update';
    createMissingCatalog?: boolean;
  }): Promise<{
    created: number;
    updated: number;
    skipped: number;
    errors: Array<{ row: number; code?: string; message: string }>;
  }> {
    const response = await apiClient.post('/products/bulk-import', payload);
    return response.data.data;
  },
};
