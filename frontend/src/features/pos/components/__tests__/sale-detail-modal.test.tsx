import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { SaleDetailModal } from '../sale-detail-modal';
import type { LocalSale } from '@/lib/sync/db';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
  }),
}));

vi.mock('@/lib/sync/db', () => ({
  localDb: {
    products: { bulkGet: vi.fn().mockResolvedValue([]) },
    customers: { get: vi.fn().mockResolvedValue(null) },
    companies: { orderBy: () => ({ first: vi.fn().mockResolvedValue(null) }) },
  },
}));

vi.mock('@/lib/api/api-client', () => ({
  default: { post: vi.fn() },
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn() },
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({ effectiveRoleSlug: 'manager' }),
}));

const sale: LocalSale = {
  localId: '00045',
  createdAt: '2026-12-22T15:00:00.000Z',
  data: {
    code: '00045',
    date: '2026-12-22T15:00:00.000Z',
    amount: 1000,
    amountUsd: 20,
    exchangeRate: 50,
    paymentMethod: 1,
    status: 1,
    totalTax: 160,
    totalTaxUsd: 3.2,
    items: [
      {
        productId: 'p1',
        quantity: 1,
        unitPrice: 1000,
        unitPriceUsd: 20,
        subtotal: 1000,
        subtotalUsd: 20,
        taxAmount: 160,
      },
    ],
  },
};

describe('SaleDetailModal', () => {
  it('C3: amount 1000 tax 160 muestra subtotal 1000, IVA 160 y total 1160', async () => {
    render(
      <SaleDetailModal sale={sale} open onOpenChange={() => undefined} />,
    );

    await waitFor(() => {
      expect(screen.getByText('pos.cart.subtotal')).toBeInTheDocument();
    });
    expect(screen.getAllByText('Bs. 1000.00').length).toBeGreaterThan(0);
    expect(screen.getByText('Bs. 160.00')).toBeInTheDocument();
    expect(screen.getByText('Bs. 1160.00')).toBeInTheDocument();
    expect(screen.queryByText('Bs. 840.00')).not.toBeInTheDocument();
  });
});
