import apiClient from '@/lib/api/api-client';
import {
  ActiveSupportGrant,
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
};
