import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import PublicReceiptPage from '../components/public-receipt-page';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string, p: Record<string, string>) => `${k}:${Object.values(p).join(',')}`,
    locale: 'es',
  }),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('token=validPublicTokenValue1234567890'),
}));

const receipt = {
  storeName: 'Bodega Centro',
  taxId: 'J-00011122-3',
  saleCode: '00042',
  date: '2026-12-20T15:00:00.000Z',
  customerName: 'Ana Pérez',
  items: [
    {
      name: 'Harina PAN',
      quantity: 2,
      unitPrice: 50,
      unitPriceUsd: 1,
      subtotal: 100,
      subtotalUsd: 2,
    },
  ],
  subtotal: 100,
  subtotalUsd: 2,
  tax: 16,
  taxUsd: 0.32,
  withholding: 0,
  withholdingUsd: 0,
  total: 116,
  totalUsd: 2.32,
  exchangeRate: 50,
  payments: [{ method: 1, amount: 116, currency: 'VES' }],
};

describe('PublicReceiptPage', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ data: receipt }),
      }),
    );
  });

  it('renders the public receipt card and Cuadra footer', async () => {
    render(<PublicReceiptPage />);
    await waitFor(() => {
      expect(screen.getByText('Bodega Centro')).toBeInTheDocument();
    });
    expect(screen.getByText(/Harina PAN/)).toBeInTheDocument();
    expect(screen.getByText('receipt.public.footer')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'receipt.public.footer' })).toHaveAttribute(
      'href',
      'https://cuadra.app',
    );
  });
});
