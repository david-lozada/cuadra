export interface AdminStaff {
  id: string;
  firstName: string;
  lastName: string;
  userName: string;
  email: string;
  idRole: string;
  kind?: 'platform' | 'tenant';
  isActive: boolean;
  mustChangePassword: boolean;
  role?: { id: string; name: string; slug: string; type?: string; level?: number };
}

export interface CreateAdminStaffRequest {
  firstName: string;
  lastName: string;
  userName: string;
  email: string;
  idRole: string;
  password: string;
  isActive?: boolean;
}

export interface UpdateAdminStaffRequest {
  isActive?: boolean;
  roleId?: string;
}
