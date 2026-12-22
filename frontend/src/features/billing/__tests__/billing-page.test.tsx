import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import BillingPage from '@/features/billing/components/billing-page';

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

import { useAuth } from '@/providers/auth-provider';
import { useBilling } from '@/features/billing/hooks/use-billing';

const mockUseAuth = vi.mocked(useAuth);
const mockUseBilling = vi.mocked(useBilling);

describe('BillingPage access', () => {
  beforeEach(() => {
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
  });
});
