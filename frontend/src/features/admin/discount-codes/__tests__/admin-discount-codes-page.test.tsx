import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import AdminDiscountCodesPage from '@/features/admin/discount-codes/components/admin-discount-codes-page';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string, params?: Record<string, string>) =>
      params ? `${k}:${Object.values(params).join(',')}` : k,
  }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({ systemRoleSlug: 'master' }),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/lib/api/user-facing-api-error', () => ({
  userFacingApiError: (_err: unknown, fallback: string) => fallback,
}));

vi.mock('@/features/admin/discount-codes/hooks/use-admin-discount-codes', () => ({
  useAdminDiscountCodes: () => ({
    items: [
      {
        id: 'code-1',
        code: 'AMIGO50',
        type: 'PERCENTAGE',
        value: 50,
        applicableIntervals: [],
        duration: 'ONCE',
        durationCycles: null,
        maxRedemptions: 10,
        maxPerOrg: 1,
        reservedCount: 1,
        redeemedCount: 2,
        startsAt: null,
        expiresAt: null,
        isActive: true,
        note: 'Amigos',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        planIds: [],
        plans: [],
        createdBy: { id: 'admin-1', firstName: 'Ada', lastName: 'Admin' },
        redemptionCount: 3,
      },
    ],
    isLoading: false,
    create: { mutate: vi.fn(), isPending: false },
    update: { mutate: vi.fn(), isPending: false },
  }),
}));

vi.mock('@/features/billing/services/subscription-payment.service', () => ({
  subscriptionPaymentService: {
    listAdminPlans: vi.fn().mockResolvedValue([]),
  },
}));

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe('AdminDiscountCodesPage', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  });

  it('lists discount codes with usage and a create action for master', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <TooltipProvider>
          <AdminDiscountCodesPage />
        </TooltipProvider>
      </QueryClientProvider>,
    );

    expect((await screen.findAllByText('AMIGO50')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('50%').length).toBeGreaterThan(0);
    expect(
      screen.getAllByText('admin.discountCodes.usage:2,10,1').length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'admin.discountCodes.new' })).toBeInTheDocument();
  });
});
