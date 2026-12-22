import apiClient from '@/lib/api/api-client';
import {
  AdminStaff,
  CreateAdminStaffRequest,
  UpdateAdminStaffRequest,
} from '../models/admin-staff.model';

export const adminStaffService = {
  async getAll(isActive?: string): Promise<AdminStaff[]> {
    const params: Record<string, string> = {};
    if (isActive) params.isActive = isActive;
    const response = await apiClient.get('/admin/staff', { params });
    return response.data.data;
  },

  async create(data: CreateAdminStaffRequest): Promise<AdminStaff> {
    const response = await apiClient.post('/admin/staff', data);
    return response.data.data;
  },

  async update(id: string, data: UpdateAdminStaffRequest): Promise<AdminStaff> {
    const response = await apiClient.patch(`/admin/staff/${id}`, data);
    return response.data.data;
  },

  async permanentDelete(id: string): Promise<void> {
    await apiClient.delete(`/admin/staff/${id}/permanent`);
  },
};
