import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/api-client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

import apiClient from '@/lib/api/api-client';
import { billingService } from '../billing.service';

const mockGet = vi.mocked(apiClient.get);

describe('billingService.getPlans', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('loads tenant plans from GET /subscription-payments/plans', async () => {
    const plans = [
      {
        id: 'plan-1',
        name: 'basico',
        label: 'Básico',
        amount: 19,
        annualAmount: 190,
        currency: 'usd',
        interval: 'monthly',
        features: '[]',
        maxUsers: 5,
        isActive: true,
      },
    ];
    mockGet.mockResolvedValue({ data: { data: plans } });

    await expect(billingService.getPlans()).resolves.toEqual(plans);
    expect(mockGet).toHaveBeenCalledWith('/subscription-payments/plans');
    expect(mockGet).not.toHaveBeenCalledWith('/admin/plans');
  });
});
