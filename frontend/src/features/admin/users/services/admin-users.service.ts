import apiClient from '@/lib/api/api-client';
import { AdminUser, CreateAdminUserRequest, UpdateAdminUserRequest } from '../models/admin-user.model';

export const adminUsersService = {
  async getAll(
    status?: string,
    organizationId?: string,
    limit?: number,
  ): Promise<AdminUser[]> {
    const params: Record<string, string> = {};
    if (status) params.status = status;
    if (organizationId) params.organizationId = organizationId;
    if (limit) params.limit = String(limit);
    const response = await apiClient.get('/admin/users', { params });
    return response.data.data;
  },

  async create(data: CreateAdminUserRequest): Promise<AdminUser> {
    const response = await apiClient.post('/admin/users', data);
    return response.data.data;
  },

  async getById(id: string): Promise<AdminUser> {
    const response = await apiClient.get(`/admin/users/${id}`);
    return response.data.data;
  },

  async update(id: string, data: UpdateAdminUserRequest): Promise<AdminUser> {
    const response = await apiClient.patch(`/admin/users/${id}`, data);
    return response.data.data;
  },

  async deactivate(id: string): Promise<void> {
    await apiClient.delete(`/admin/users/${id}`);
  },

  async permanentDelete(id: string): Promise<void> {
    await apiClient.delete(`/admin/users/${id}/permanent`);
  },

  async archive(id: string): Promise<AdminUser> {
    const response = await apiClient.post(`/admin/users/${id}/archive`);
    return response.data.data;
  },

  async restore(id: string): Promise<AdminUser> {
    const response = await apiClient.post(`/admin/users/${id}/restore`);
    return response.data.data;
  },

  async resetPassword(id: string): Promise<void> {
    await apiClient.post(`/admin/users/${id}/reset-password`);
  },
};
