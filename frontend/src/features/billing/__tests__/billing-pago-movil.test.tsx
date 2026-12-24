import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { BillingPagoMovil } from '@/features/billing/components/billing-pago-movil';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
  }),
}));

const create = vi.fn();
const loadConfig = vi.fn();
vi.mock('@/features/billing/hooks/use-subscription-payment', () => ({
  useSubscriptionPayment: () => ({
    config: {
      pagoMovil: { phoneNumber: '04140000000', bankId: '0102', idNumber: 'J-1' },
    },
    loadConfig,
    submitting: false,
    create,
  }),
}));

vi.mock('@/features/exchange-rates/services/exchange-rate.service', () => ({
  exchangeRateService: {
    getLatest: vi.fn().mockResolvedValue({ rateBcvUsd: 100 }),
  },
}));

vi.mock('@/features/billing/services/subscription-payment.service', () => ({
  subscriptionPaymentService: {
    getActiveDiscount: vi.fn().mockResolvedValue(null),
    validateDiscount: vi.fn(),
  },
}));

vi.mock('@/lib/api/user-facing-api-error', () => ({
  toastUserFacingApiError: vi.fn(),
  userFacingApiError: (_err: unknown, fallback: string) => fallback,
}));

vi.mock('@/lib/api/upload', () => ({
  uploadFile: vi.fn(),
}));

describe('BillingPagoMovil', () => {
  beforeEach(() => {
    create.mockReset();
  });

  it('blocks submit until bank, phone, and reference are filled and shows the VES amount', async () => {
    render(
      <BillingPagoMovil
        plan={{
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
        }}
        open
        onOpenChange={vi.fn()}
      />,
    );

    expect(await screen.findByText(/Bs\. 2\.900,00/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'subscription.payment.submit' }));
    expect(
      await screen.findByText('subscription.payment.error.pagoMovilIncomplete'),
    ).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });
});


