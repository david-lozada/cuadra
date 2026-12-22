'use client';

import { useOptimisticCrud } from '@/hooks/use-optimistic-crud';
import { AdminUser, CreateAdminUserRequest, UpdateAdminUserRequest } from '../models/admin-user.model';
import { adminUsersService } from '../services/admin-users.service';

function buildOptimistic(data: CreateAdminUserRequest, tempId: string): AdminUser {
  return {
    id: tempId,
    firstName: data.firstName,
    lastName: data.lastName,
    userName: data.userName,
    email: data.email,
    idRole: data.idRole,
    isActive: data.isActive ?? true,
    archivedAt: null,
    mustChangePassword: false,
  };
}

export function useAdminUsers(status?: string, organizationId?: string) {
  return useOptimisticCrud<AdminUser, CreateAdminUserRequest, UpdateAdminUserRequest>({
    queryKey: ['adminUsers', status ?? 'active', organizationId ?? 'all'],
    queryFn: () => adminUsersService.getAll(status ?? 'active', organizationId),
    createFn: (data) => adminUsersService.create(data),
    updateFn: (id, data) => adminUsersService.update(id, data),
    deleteFn: (id) => adminUsersService.permanentDelete(id),
    buildOptimistic,
  });
}
