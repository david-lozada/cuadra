import apiClient from '@/lib/api/api-client';
import { AdminUser, CreateAdminUserRequest, UpdateAdminUserRequest } from '../models/admin-user.model';

export const adminUsersService = {
  async getAll(
    status?: string,
    organizationId?: string,
    limit?: number,
    search?: string,
  ): Promise<AdminUser[]> {
    const result = await this.list({ status, organizationId, limit, search });
    return result.data;
  },

  async list(options: {
    status?: string;
    organizationId?: string;
    limit?: number;
    page?: number;
    search?: string;
  } = {}): Promise<{ data: AdminUser[]; total: number }> {
    const params: Record<string, string> = {};
    if (options.status) params.status = options.status;
    if (options.organizationId) params.organizationId = options.organizationId;
    if (options.limit) params.limit = String(options.limit);
    if (options.page) params.page = String(options.page);
    if (options.search?.trim()) params.search = options.search.trim();
    const response = await apiClient.get('/admin/users', { params });
    const data = (response.data.data ?? []) as AdminUser[];
    return {
      data,
      total: response.data.meta?.total ?? data.length,
    };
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
