import apiClient from '@/lib/api/api-client';
import type {
  AdminDiscountCode,
  AdminDiscountRedemption,
  CreateAdminDiscountCodeRequest,
  UpdateAdminDiscountCodeRequest,
} from '../models/admin-discount-code.model';

export const adminDiscountCodesService = {
  async getAll(): Promise<AdminDiscountCode[]> {
    const response = await apiClient.get('/admin/discount-codes', {
      params: { page: 1, limit: 100 },
    });
    return response.data.data;
  },

  async create(data: CreateAdminDiscountCodeRequest): Promise<AdminDiscountCode> {
    const response = await apiClient.post('/admin/discount-codes', data);
    return response.data.data;
  },

  async update(
    id: string,
    data: UpdateAdminDiscountCodeRequest,
  ): Promise<AdminDiscountCode> {
    const response = await apiClient.patch(`/admin/discount-codes/${id}`, data);
    return response.data.data;
  },

  async listRedemptions(id: string): Promise<AdminDiscountRedemption[]> {
    const response = await apiClient.get(`/admin/discount-codes/${id}/redemptions`, {
      params: { page: 1, limit: 100 },
    });
    return response.data.data;
  },
};
