import apiClient from '@/lib/api/api-client';
import {
  SystemPagoMovilConfig,
  SubscriptionPayment,
  SubscriptionPlan,
  CreateSubscriptionPaymentRequest,
  ReviewSubscriptionPaymentRequest,
  AdminSubscriptionPaymentFilters,
  FiscalProfile,
  UpdateFiscalProfileRequest,
  DiscountQuote,
  ValidateDiscountRequest,
} from '../models/subscription-payment.model';

export const subscriptionPaymentService = {
  async getConfig(): Promise<SystemPagoMovilConfig> {
    const res = await apiClient.get('/subscription-payments/config');
    return res.data.data;
  },

  async findAll(status?: string): Promise<SubscriptionPayment[]> {
    const params = status ? { status } : {};
    const res = await apiClient.get('/subscription-payments', { params });
    return res.data.data;
  },

  async findAllAdmin(
    filters?: AdminSubscriptionPaymentFilters | string,
  ): Promise<SubscriptionPayment[]> {
    const params =
      typeof filters === 'string'
        ? { status: filters }
        : Object.fromEntries(
            Object.entries(filters ?? {}).filter(
              ([, value]) => value !== undefined && value !== '',
            ),
          );
    const res = await apiClient.get('/subscription-payments/admin', { params });
    return res.data.data;
  },

  async listAdminPlans(): Promise<SubscriptionPlan[]> {
    const res = await apiClient.get('/admin/plans', { params: { limit: 100 } });
    return res.data.data;
  },

  async create(dto: CreateSubscriptionPaymentRequest): Promise<SubscriptionPayment> {
    const res = await apiClient.post('/subscription-payments', dto);
    return res.data.data;
  },

  async validateDiscount(dto: ValidateDiscountRequest): Promise<DiscountQuote> {
    const res = await apiClient.post('/subscription-payments/validate-discount', dto);
    return res.data.data;
  },

  async getActiveDiscount(params: {
    planId: string;
    billingInterval?: 'monthly' | 'annual';
  }): Promise<DiscountQuote | null> {
    const res = await apiClient.get('/subscription-payments/active-discount', { params });
    return res.data.data ?? null;
  },

  async review(id: string, dto: ReviewSubscriptionPaymentRequest): Promise<SubscriptionPayment> {
    const res = await apiClient.patch(`/subscription-payments/${id}/review`, dto);
    return res.data.data;
  },

  async getFiscalProfile(): Promise<FiscalProfile> {
    const res = await apiClient.get('/subscription-payments/fiscal-profile');
    return res.data.data;
  },

  async updateFiscalProfile(dto: UpdateFiscalProfileRequest): Promise<FiscalProfile> {
    const res = await apiClient.patch('/subscription-payments/fiscal-profile', dto);
    return res.data.data;
  },
};
