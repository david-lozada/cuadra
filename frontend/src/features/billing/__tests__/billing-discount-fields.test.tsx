import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BillingDiscountFields } from '@/features/billing/components/billing-discount-fields';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string, params?: Record<string, string>) =>
      params ? `${k}:${Object.values(params).join(',')}` : k,
  }),
}));

vi.mock('@/lib/api/user-facing-api-error', () => ({
  toastUserFacingApiError: vi.fn(),
}));

const validateDiscount = vi.fn();
const getActiveDiscount = vi.fn();
vi.mock('@/features/billing/services/subscription-payment.service', () => ({
  subscriptionPaymentService: {
    validateDiscount: (...args: unknown[]) => validateDiscount(...args),
    getActiveDiscount: (...args: unknown[]) => getActiveDiscount(...args),
  },
}));

describe('BillingDiscountFields', () => {
  beforeEach(() => {
    validateDiscount.mockReset();
    getActiveDiscount.mockReset();
    getActiveDiscount.mockResolvedValue(null);
  });

  it('applies a code and shows the USD/Bs breakdown', async () => {
    const onQuoteChange = vi.fn();
    validateDiscount.mockResolvedValue({
      code: 'AMIGO50',
      type: 'PERCENTAGE',
      value: 50,
      originalAmountCents: 2900,
      discountAmountCents: 1450,
      finalAmountCents: 1450,
      isCourtesy: false,
    });

    const { rerender } = render(
      <BillingDiscountFields
        planId="plan-1"
        interval="monthly"
        originalAmountUsd={29}
        exchangeRate={100}
        quote={null}
        onQuoteChange={onQuoteChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'subscription.payment.discount.prompt' }));
    fireEvent.change(screen.getByPlaceholderText('subscription.payment.discount.placeholder'), {
      target: { value: 'amigo50' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'subscription.payment.discount.apply' }));

    await waitFor(() => {
      expect(validateDiscount).toHaveBeenCalledWith({
        code: 'AMIGO50',
        planId: 'plan-1',
        billingInterval: 'monthly',
      });
    });
    expect(onQuoteChange).toHaveBeenCalled();

    rerender(
      <BillingDiscountFields
        planId="plan-1"
        interval="monthly"
        originalAmountUsd={29}
        exchangeRate={100}
        quote={{
          code: 'AMIGO50',
          type: 'PERCENTAGE',
          value: 50,
          originalAmountCents: 2900,
          discountAmountCents: 1450,
          finalAmountCents: 1450,
          isCourtesy: false,
        }}
        onQuoteChange={onQuoteChange}
      />,
    );

    expect(screen.getByText('subscription.payment.discount.subtotal')).toBeInTheDocument();
    expect(screen.getByText('subscription.payment.discount.discountLine:AMIGO50')).toBeInTheDocument();
    expect(screen.getByText('subscription.payment.discount.total')).toBeInTheDocument();
    expect(screen.getAllByText(/\$14\.50/).length).toBeGreaterThan(0);
  });

  it('shows courtesy copy when the quote is 100% off', async () => {
    render(
      <BillingDiscountFields
        planId="plan-1"
        interval="monthly"
        originalAmountUsd={29}
        exchangeRate={100}
        quote={{
          code: 'CORTESIA',
          type: 'PERCENTAGE',
          value: 100,
          originalAmountCents: 2900,
          discountAmountCents: 2900,
          finalAmountCents: 0,
          isCourtesy: true,
        }}
        onQuoteChange={vi.fn()}
      />,
    );

    expect(await screen.findByText('subscription.payment.discount.courtesyHint')).toBeInTheDocument();
  });
});
