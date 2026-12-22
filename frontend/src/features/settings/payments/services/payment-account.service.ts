import apiClient from '@/lib/api/api-client';
import type {
  PaymentAccount,
  PaymentAccountPayload,
} from '../models/payment-account.model';

export const paymentAccountService = {
  async list(activeOnly = false): Promise<PaymentAccount[]> {
    const response = await apiClient.get('/payment-accounts', {
      params: activeOnly ? { active: true } : undefined,
    });
    return response.data.data ?? [];
  },

  async create(data: PaymentAccountPayload): Promise<PaymentAccount> {
    const response = await apiClient.post('/payment-accounts', data);
    return response.data.data;
  },

  async update(
    id: string,
    data: Partial<PaymentAccountPayload>,
  ): Promise<PaymentAccount> {
    const response = await apiClient.patch(`/payment-accounts/${id}`, data);
    return response.data.data;
  },

  async setActive(id: string, isActive: boolean): Promise<PaymentAccount> {
    const response = await apiClient.patch(`/payment-accounts/${id}/active`, {
      isActive,
    });
    return response.data.data;
  },

  async setDefault(id: string): Promise<PaymentAccount> {
    const response = await apiClient.post(`/payment-accounts/${id}/default`);
    return response.data.data;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/payment-accounts/${id}`);
  },
};
