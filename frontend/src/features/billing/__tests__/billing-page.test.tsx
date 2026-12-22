import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import BillingPage from '@/features/billing/components/billing-page';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
  }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({
    currentOrg: {
      id: 'org-1',
      name: 'Acme',
      slug: 'acme',
      plan: { name: 'negocio', label: 'Negocio', features: '[]' },
      subscriptionStatus: 'active',
      subscriptionExpiresAt: '2026-12-31T00:00:00.000Z',
      billingInterval: 'monthly',
    },
  }),
}));

vi.mock('@/features/billing/hooks/use-billing', () => ({
  useBilling: () => ({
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
    error: null,
  }),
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

describe('BillingPage subscription payments', () => {
  beforeEach(() => {
    findAll.mockReset();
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
