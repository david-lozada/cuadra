export interface User {
  id: string;
  firstName: string;
  lastName: string;
  userName: string;
  email: string;
  idRole: string;
  isActive: boolean;
  lastLogin?: string | null;
  role?: {
    id: string;
    name: string;
    slug: string;
    level?: number;
  };
  companies?: Array<{ id: string; name: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserRequest {
  firstName: string;
  lastName: string;
  userName: string;
  password: string;
  email: string;
  idRole: string;
  isActive?: boolean;
  companyIds?: string[];
}

export interface UpdateUserRequest {
  firstName?: string;
  lastName?: string;
  userName?: string;
  password?: string;
  email?: string;
  idRole?: string;
  isActive?: boolean;
  companyIds?: string[];
}
