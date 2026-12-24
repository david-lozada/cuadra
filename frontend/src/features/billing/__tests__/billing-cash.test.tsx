import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BillingCash } from '@/features/billing/components/billing-cash';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
  }),
}));

const create = vi.fn();
vi.mock('@/features/billing/hooks/use-subscription-payment', () => ({
  useSubscriptionPayment: () => ({
    submitting: false,
    create,
  }),
}));

vi.mock('@/features/exchange-rates/services/exchange-rate.service', () => ({
  exchangeRateService: {
    getLatest: vi.fn().mockResolvedValue({ rateBcvUsd: 100 }),
  },
}));

const getActiveDiscount = vi.fn();
vi.mock('@/features/billing/services/subscription-payment.service', () => ({
  subscriptionPaymentService: {
    getActiveDiscount: (...args: unknown[]) => getActiveDiscount(...args),
    validateDiscount: vi.fn(),
  },
}));

vi.mock('@/lib/api/user-facing-api-error', () => ({
  toastUserFacingApiError: vi.fn(),
}));

const plan = {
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
};

describe('BillingCash', () => {
  beforeEach(() => {
    create.mockReset();
    getActiveDiscount.mockReset();
    getActiveDiscount.mockResolvedValue(null);
    create.mockResolvedValue(true);
  });

  it('submits a courtesy payment when a 100% code is already active', async () => {
    getActiveDiscount.mockResolvedValue({
      code: 'CORTESIA',
      type: 'PERCENTAGE',
      value: 100,
      originalAmountCents: 2900,
      discountAmountCents: 2900,
      finalAmountCents: 0,
      isCourtesy: true,
    });

    render(
      <BillingCash plan={plan} open onOpenChange={vi.fn()} />,
    );

    expect(
      await screen.findByText('subscription.payment.discount.courtesyHint'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('subscription.payment.cashInstructions'),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'subscription.payment.cashSubmit' }),
    );

    await waitFor(() => {
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'courtesy',
          discountCode: 'CORTESIA',
        }),
      );
    });
  });
});
