'use client';

import { useOptimisticCrud } from '@/hooks/use-optimistic-crud';
import {
  AdminStaff,
  CreateAdminStaffRequest,
  UpdateAdminStaffRequest,
} from '../models/admin-staff.model';
import { adminStaffService } from '../services/admin-staff.service';

function buildOptimistic(data: CreateAdminStaffRequest, tempId: string): AdminStaff {
  return {
    id: tempId,
    firstName: data.firstName,
    lastName: data.lastName,
    userName: data.userName,
    email: data.email,
    idRole: data.idRole,
    kind: 'platform',
    isActive: data.isActive ?? true,
    mustChangePassword: false,
  };
}

export function useAdminStaff(isActive?: string) {
  return useOptimisticCrud<AdminStaff, CreateAdminStaffRequest, UpdateAdminStaffRequest>({
    queryKey: ['adminStaff', isActive ?? 'true'],
    queryFn: () => adminStaffService.getAll(isActive),
    createFn: (data) => adminStaffService.create(data),
    updateFn: (id, data) => adminStaffService.update(id, data),
    deleteFn: (id) => adminStaffService.permanentDelete(id),
    buildOptimistic,
  });
}
