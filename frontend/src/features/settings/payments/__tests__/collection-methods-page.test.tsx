import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import CollectionMethodsPage from '../components/collection-methods-page';

vi.mock('@/i18n', () => ({
  useI18n: () => ({ t: (k: string) => k, tp: (k: string) => k }),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/features/settings/payments/hooks/use-payment-accounts', () => ({
  usePaymentAccounts: () => ({
    accounts: [
      {
        id: 'acc-1',
        organizationId: 'org-1',
        alias: 'Caja principal',
        type: 'pago_movil',
        currency: 'VES',
        details: {
          bankId: '0102',
          phoneNumber: '04141234567',
          idNumber: 'V-12345678',
        },
        isActive: true,
        isDefault: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    loading: false,
    error: null,
    create: { mutate: vi.fn(), isPending: false },
    update: { mutate: vi.fn(), isPending: false },
    setActive: { mutate: vi.fn(), isPending: false },
    setDefault: { mutate: vi.fn(), isPending: false },
    remove: { mutate: vi.fn(), isPending: false },
  }),
}));

describe('CollectionMethodsPage', () => {
  it('explains collection methods separately from billing and lists accounts', () => {
    render(<CollectionMethodsPage />);
    expect(screen.getByText('collectionMethods.subtitle')).toBeInTheDocument();
    expect(screen.getByText('Caja principal')).toBeInTheDocument();
    expect(screen.getByText('collectionMethods.default')).toBeInTheDocument();
  });
});
