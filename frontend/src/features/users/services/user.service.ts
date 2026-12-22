import apiClient from '@/lib/api/api-client';
import { User, CreateUserRequest, UpdateUserRequest } from '../models/user.model';

export const userService = {
  async getAll(): Promise<User[]> {
    const response = await apiClient.get('/users', { params: { limit: 100 } });
    return response.data.data;
  },

  async getById(id: string): Promise<User> {
    const response = await apiClient.get(`/users/${id}`);
    return response.data.data;
  },

  async create(data: CreateUserRequest): Promise<User> {
    const response = await apiClient.post('/users', data);
    return response.data.data;
  },

  async update(id: string, data: UpdateUserRequest): Promise<User> {
    const response = await apiClient.patch(`/users/${id}`, data);
    return response.data.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/users/${id}`);
  },

  async permanentDelete(id: string): Promise<void> {
    await apiClient.delete(`/users/${id}/permanent`);
  },

  async getCompanies(id: string): Promise<Array<{ companyId: string; isDefault: boolean }>> {
    const response = await apiClient.get(`/users/${id}/companies`);
    return response.data.data;
  },

  async setCompanies(id: string, companyIds: string[], defaultCompanyId?: string) {
    const response = await apiClient.put(`/users/${id}/companies`, {
      companyIds,
      defaultCompanyId,
    });
    return response.data.data;
  },
};
