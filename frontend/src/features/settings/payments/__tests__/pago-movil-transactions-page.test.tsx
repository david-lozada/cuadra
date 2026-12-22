import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import PagoMovilTransactionsPage from '../components/pago-movil-transactions-page';

vi.mock('@/i18n', () => ({
  useI18n: () => ({ t: (k: string) => k, tp: (k: string) => k }),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/lib/api/upload', () => ({
  uploadFile: vi.fn(),
}));

vi.mock('@/components/ui/role-guard', () => ({
  RoleGuard: ({ children }: { children: ReactNode }) => children,
}));

const openProof = vi.fn().mockResolvedValue(undefined);
vi.mock('@/lib/api/proof', () => ({
  openProof: (...args: unknown[]) => openProof(...args),
}));

vi.mock('@/features/settings/payments/hooks/use-pago-movil-transactions', () => ({
  usePagoMovilTransactions: () => ({
    items: [
      {
        id: 'tx-1',
        organizationId: 'org-1',
        userId: 'user-1',
        amountVes: 100,
        amountUsd: 2,
        bankId: '0102',
        phoneNumber: '04141234567',
        reference: 'REF1',
        proofImage: '/uploads/proof.jpg',
        status: 'pending',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    isLoading: false,
    create: { mutate: vi.fn(), isPending: false },
    review: { mutate: vi.fn(), isPending: false },
  }),
}));

describe('PagoMovilTransactionsPage proof links', () => {
  beforeEach(() => {
    openProof.mockClear();
    openProof.mockResolvedValue(undefined);
  });

  it('opens stored proof paths through the authenticated viewer', async () => {
    const user = userEvent.setup();
    render(<PagoMovilTransactionsPage />);

    const viewButtons = screen.getAllByRole('button', { name: 'common.view' });
    await user.click(viewButtons[0]);

    expect(openProof).toHaveBeenCalledWith('/uploads/proof.jpg');
    expect(screen.queryByRole('link', { name: 'common.view' })).not.toBeInTheDocument();
  });
});
