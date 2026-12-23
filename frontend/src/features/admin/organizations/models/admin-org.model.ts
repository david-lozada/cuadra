export interface AdminOrg {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  archivedAt?: string | null;
  archivedById?: string | null;
  createdAt: string;
  updatedAt: string;
  plan?: { id: string; name: string; label: string } | null;
  fiscalName?: string | null;
  taxId?: string | null;
  fiscalAddress?: string | null;
  billingEmail?: string | null;
  _count?: { userMemberships: number };
  userMemberships?: {
    userId: string;
    organizationId: string;
    user: { id: string; firstName: string; lastName: string; userName: string; email: string };
    role: { id: string; name: string; slug: string };
  }[];
}

export interface CreateAdminOrgRequest {
  name: string;
  slug?: string;
  planId?: string;
  isActive?: boolean;
}

export interface UpdateAdminOrgRequest {
  name?: string;
  slug?: string;
  planId?: string;
  isActive?: boolean;
}
