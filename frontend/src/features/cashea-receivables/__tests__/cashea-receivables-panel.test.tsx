import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CasheaReceivablesPanel } from '../components/cashea-receivables-panel';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
  }),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('../hooks/use-cashea-receivables', () => ({
  useCasheaReceivables: vi.fn(),
  useSettleCasheaReceivable: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { useCasheaReceivables } from '../hooks/use-cashea-receivables';

const mockQuery = vi.mocked(useCasheaReceivables);

describe('CasheaReceivablesPanel', () => {
  beforeEach(() => {
    mockQuery.mockReturnValue({
      data: [
        {
          id: '1',
          saleId: 's1',
          saleCode: '00001',
          cashRegisterSessionId: null,
          orderCode: 'CSH-1001',
          financedAmount: 40,
          currency: 'VES',
          casheaLevel: 1,
          downPaymentPercent: 60,
          casheaLine: 'principal',
          commissionPercent: null,
          expectedNet: null,
          status: 'pending',
          settledAt: null,
          settledNetAmount: null,
          commissionAmount: null,
          notes: null,
          createdAt: '2026-12-23T00:00:00.000Z',
          updatedAt: '2026-12-23T00:00:00.000Z',
        },
      ],
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useCasheaReceivables>);
  });

  it('lists pending Cashea orders and a settle action', () => {
    render(<CasheaReceivablesPanel />);
    expect(screen.getByText('CSH-1001')).toBeInTheDocument();
    expect(screen.getByText('casheaReceivables.settle')).toBeInTheDocument();
  });
});
