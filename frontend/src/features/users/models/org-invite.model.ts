export interface OrgInvite {
  id: string;
  email: string;
  role: { id: string; name: string; slug: string };
  expiresAt: string;
  createdAt: string;
  expired: boolean;
  inviteUrl: string;
}

export interface CreateOrgInviteRequest {
  email: string;
  roleId?: string;
  roleSlug?: string;
  companyIds?: string[];
}

export interface CreateOrgInviteResponse {
  id: string;
  email: string;
  role: { id: string; name: string; slug: string };
  expiresAt: string;
  emailSent: boolean;
  inviteUrl: string;
}
