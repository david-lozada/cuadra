import apiClient from '@/lib/api/api-client';
import {
  ActiveSupportGrant,
  AdminSupportAccessRequest,
  ImpersonationStartResponse,
  SupportAccessDuration,
  SupportAccessStatus,
} from '../models/support-access.model';

export const supportAccessService = {
  async getStatus(): Promise<SupportAccessStatus> {
    const response = await apiClient.get('/support-access');
    return response.data.data;
  },

  async grant(duration: SupportAccessDuration): Promise<SupportAccessStatus> {
    const response = await apiClient.post('/support-access/grant', { duration });
    return response.data.data;
  },

  async revoke(): Promise<void> {
    await apiClient.post('/support-access/revoke');
  },

  async listActiveGrants(): Promise<ActiveSupportGrant[]> {
    const response = await apiClient.get('/admin/impersonation/grants');
    return response.data.data;
  },

  async start(targetUserId: string, organizationId?: string, reason?: string): Promise<ImpersonationStartResponse> {
    const response = await apiClient.post('/admin/impersonation/start', {
      targetUserId,
      organizationId,
      reason,
    });
    return response.data.data;
  },

  async stop(): Promise<void> {
    await apiClient.post('/admin/impersonation/stop');
  },

  async listRequests(): Promise<AdminSupportAccessRequest[]> {
    const response = await apiClient.get('/admin/impersonation/requests');
    return response.data.data;
  },

  async createRequest(payload: {
    targetUserId: string;
    reason: string;
    durationMinutes: number;
    organizationId?: string;
  }): Promise<AdminSupportAccessRequest> {
    const response = await apiClient.post('/admin/impersonation/requests', payload);
    return response.data.data;
  },

  async cancelRequest(id: string): Promise<AdminSupportAccessRequest> {
    const response = await apiClient.post(`/admin/impersonation/requests/${id}/cancel`);
    return response.data.data;
  },

  async approveRequest(id: string): Promise<SupportAccessStatus> {
    const response = await apiClient.post(`/support-access/requests/${id}/approve`);
    return response.data.data;
  },

  async rejectRequest(id: string): Promise<void> {
    await apiClient.post(`/support-access/requests/${id}/reject`);
  },
};
