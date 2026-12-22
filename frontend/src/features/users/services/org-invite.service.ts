import apiClient from '@/lib/api/api-client';
import type {
  CreateOrgInviteRequest,
  CreateOrgInviteResponse,
  OrgInvite,
} from '../models/org-invite.model';

export const orgInviteService = {
  async list(): Promise<OrgInvite[]> {
    const response = await apiClient.get('/users/invites', { params: { limit: 100 } });
    return response.data.data;
  },

  async create(data: CreateOrgInviteRequest): Promise<CreateOrgInviteResponse> {
    const response = await apiClient.post('/users/invites', data);
    return response.data.data;
  },

  async resend(id: string): Promise<CreateOrgInviteResponse> {
    const response = await apiClient.post(`/users/invites/${id}/resend`);
    return response.data.data;
  },

  async revoke(id: string): Promise<void> {
    await apiClient.delete(`/users/invites/${id}`);
  },
};
