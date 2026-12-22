import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import BillingPage from '@/features/billing/components/billing-page';
import { useAuth } from '@/providers/auth-provider';
import { useBilling } from '@/features/billing/hooks/use-billing';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
    locale: 'es',
  }),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/features/billing/hooks/use-billing', () => ({
  useBilling: vi.fn(),
}));

const findAll = vi.fn();
vi.mock('@/features/billing/services/subscription-payment.service', () => ({
  subscriptionPaymentService: {
    findAll: (...args: unknown[]) => findAll(...args),
  },
}));

vi.mock('@/lib/api/user-facing-api-error', () => ({
  userFacingApiError: (_err: unknown, fallback: string) => fallback,
}));

const mockUseAuth = vi.mocked(useAuth);
const mockUseBilling = vi.mocked(useBilling);

const executiveOrg = {
  id: 'org-1',
  name: 'Acme',
  slug: 'acme',
  plan: { name: 'negocio', label: 'Negocio', features: '[]' },
  subscriptionStatus: 'active' as const,
  subscriptionExpiresAt: '2026-12-31T00:00:00.000Z',
  billingInterval: 'monthly',
};

describe('BillingPage access', () => {
  beforeEach(() => {
    findAll.mockReset();
    findAll.mockResolvedValue([]);
    mockUseBilling.mockReturnValue({
      plans: [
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
      ],
      loading: false,
      checkoutLoading: false,
      error: null,
      loadPlans: vi.fn(),
      subscribe: vi.fn(),
    });
  });

  it('shows a permission notice for managers instead of plans', () => {
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'manager',
      currentOrg: { subscriptionStatus: 'inactive', plan: null },
    } as ReturnType<typeof useAuth>);

    render(<BillingPage />);

    expect(screen.getByText('billing.accessDenied.title')).toBeInTheDocument();
    expect(screen.getByText('billing.accessDenied.description')).toBeInTheDocument();
    expect(screen.queryByText('Básico')).not.toBeInTheDocument();
    expect(mockUseBilling).not.toHaveBeenCalled();
  });

  it('shows a permission notice for employees', () => {
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'employee',
      currentOrg: { subscriptionStatus: 'inactive', plan: null },
    } as ReturnType<typeof useAuth>);

    render(<BillingPage />);

    expect(screen.getByText('billing.accessDenied.title')).toBeInTheDocument();
    expect(mockUseBilling).not.toHaveBeenCalled();
  });

  it('renders plans for executives', () => {
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'executive',
      currentOrg: {
        subscriptionStatus: 'active',
        subscriptionExpiresAt: '2026-12-31',
        plan: { name: 'basico', label: 'Básico' },
      },
    } as ReturnType<typeof useAuth>);

    render(<BillingPage />);

    expect(screen.getByText('Básico')).toBeInTheDocument();
    expect(screen.queryByText('billing.accessDenied.title')).not.toBeInTheDocument();
    expect(screen.getByText('landing.pricing.basico.f1')).toBeInTheDocument();
    expect(screen.getByText('landing.pricing.basico.f3')).toBeInTheDocument();
  });
});

describe('BillingPage subscription payments', () => {
  beforeEach(() => {
    findAll.mockReset();
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'executive',
      currentOrg: executiveOrg,
    } as ReturnType<typeof useAuth>);
    mockUseBilling.mockReturnValue({
      plans: [
        {
          id: 'plan-1',
          name: 'negocio',
          label: 'Negocio',
          amount: 2900,
          annualAmount: 29000,
          currency: 'usd',
          interval: 'monthly',
          features: '[]',
          maxUsers: 10,
          isActive: true,
        },
      ],
      loading: false,
      checkoutLoading: false,
      error: null,
      loadPlans: vi.fn(),
      subscribe: vi.fn(),
    });
  });

  it('renders payment history with translated status and rejection reason', async () => {
    findAll.mockResolvedValue([
      {
        id: 'pay-1',
        organizationId: 'org-1',
        planId: 'plan-1',
        method: 'pago_movil',
        amountUsd: 29,
        billingInterval: 'annual',
        status: 'rejected',
        reference: 'REF-9',
        notes: 'Referencia ilegible',
        createdAt: '2026-12-01T00:00:00.000Z',
        plan: { id: 'plan-1', name: 'negocio', label: 'Negocio', amount: 2900 },
      },
    ]);

    render(<BillingPage />);

    expect(await screen.findByText('subscription.payment.historyTitle')).toBeInTheDocument();
    expect(screen.getByText('subscription.payment.status.rejected')).toBeInTheDocument();
    expect(screen.getByText(/billing.annualShort/)).toBeInTheDocument();
    expect(screen.getByText(/Referencia ilegible/)).toBeInTheDocument();
    expect(screen.getByText('billing.renew')).toBeInTheDocument();
  });

  it('blocks new payments while a pending request exists', async () => {
    findAll.mockResolvedValue([
      {
        id: 'pay-2',
        organizationId: 'org-1',
        planId: 'plan-1',
        method: 'cash_usd',
        amountUsd: 29,
        billingInterval: 'monthly',
        status: 'pending',
        createdAt: '2026-12-02T00:00:00.000Z',
        plan: { id: 'plan-1', name: 'negocio', label: 'Negocio', amount: 2900 },
      },
    ]);

    render(<BillingPage />);

    expect(await screen.findByText('subscription.payment.pendingBlocked')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /subscription.payment.pagoMovil/ })).toBeDisabled();
    });
  });
});
