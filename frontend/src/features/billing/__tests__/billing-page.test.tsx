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
const getFiscalProfile = vi.fn();
const updateFiscalProfile = vi.fn();
vi.mock('@/features/billing/services/subscription-payment.service', () => ({
  subscriptionPaymentService: {
    findAll: (...args: unknown[]) => findAll(...args),
    getFiscalProfile: (...args: unknown[]) => getFiscalProfile(...args),
    updateFiscalProfile: (...args: unknown[]) => updateFiscalProfile(...args),
  },
}));

vi.mock('@/lib/api/invoice-pdf', () => ({
  downloadSubscriptionInvoicePdf: vi.fn(),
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
    getFiscalProfile.mockReset();
    getFiscalProfile.mockResolvedValue({
      id: 'org-1',
      name: 'Acme',
      fiscalName: 'Acme C.A.',
      taxId: 'J-12345678-9',
      fiscalAddress: 'Caracas',
      billingEmail: 'caja@acme.test',
    });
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

  it('hides retired Empresarial plans from the billing catalog', () => {
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'executive',
      currentOrg: {
        subscriptionStatus: 'active',
        subscriptionExpiresAt: '2026-12-31',
        plan: { name: 'profesional', label: 'Profesional' },
      },
    } as ReturnType<typeof useAuth>);
    mockUseBilling.mockReturnValue({
      plans: [
        {
          id: 'plan-basico',
          name: 'basico',
          label: 'Básico',
          amount: 1200,
          annualAmount: 12000,
          currency: 'usd',
          interval: 'monthly',
          features: '[]',
          maxUsers: 2,
          isActive: true,
        },
        {
          id: 'plan-negocio',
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
        {
          id: 'plan-profesional',
          name: 'profesional',
          label: 'Profesional',
          amount: 5900,
          annualAmount: 59000,
          currency: 'usd',
          interval: 'monthly',
          features: '[]',
          maxUsers: 50,
          isActive: true,
        },
        {
          id: 'plan-empresarial',
          name: 'empresarial',
          label: 'Empresarial',
          amount: 14900,
          annualAmount: 149000,
          currency: 'usd',
          interval: 'monthly',
          features: '[]',
          maxUsers: 999,
          isActive: true,
        },
      ],
      loading: false,
      checkoutLoading: false,
      error: null,
      loadPlans: vi.fn(),
      subscribe: vi.fn(),
    });

    render(<BillingPage />);

    expect(screen.getByText('Básico')).toBeInTheDocument();
    expect(screen.getByText('Negocio')).toBeInTheDocument();
    expect(screen.getByText('Profesional')).toBeInTheDocument();
    expect(screen.queryByText('Empresarial')).not.toBeInTheDocument();
  });
});

describe('BillingPage subscription payments', () => {
  beforeEach(() => {
    findAll.mockReset();
    getFiscalProfile.mockReset();
    getFiscalProfile.mockResolvedValue({
      id: 'org-1',
      name: 'Acme',
      fiscalName: null,
      taxId: null,
      fiscalAddress: null,
      billingEmail: null,
    });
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
    expect(await screen.findByText('billing.fiscal.title')).toBeInTheDocument();
  });

  it('shows a PDF download for approved payments that already have a receipt', async () => {
    findAll.mockResolvedValue([
      {
        id: 'pay-3',
        organizationId: 'org-1',
        planId: 'plan-1',
        method: 'cash_usd',
        amountUsd: 29,
        billingInterval: 'monthly',
        status: 'approved',
        createdAt: '2026-12-03T00:00:00.000Z',
        plan: { id: 'plan-1', name: 'negocio', label: 'Negocio', amount: 2900 },
        invoice: {
          id: 'inv-1',
          invoiceNumber: 'CUAD-2026-000001',
          status: 'ISSUED',
          documentType: 'COMMERCIAL_RECEIPT',
          issuedAt: '2026-12-03T00:00:00.000Z',
        },
      },
    ]);

    render(<BillingPage />);

    expect(await screen.findByText(/CUAD-2026-000001/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /billing.invoice.download/ })).toBeInTheDocument();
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
