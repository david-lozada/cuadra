import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import SettlementView from '../settlement-view';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
  }),
}));

describe('SettlementView Cashea', () => {
  it('shows Cashea pending settlement separately from cash totals', () => {
    render(
      <SettlementView
        settlement={{ expectedCash: 160, countedCash: 160, difference: 0 }}
        session={{ initialCash: 100, openedAt: '2026-12-23T10:00:00.000Z', cashRegister: { name: 'Caja 1', code: 'C1' } }}
        casheaSummary={{
          totalFinanced: 40,
          totalFinancedUsd: 0,
          count: 1,
          orders: [{ orderCode: 'CSH-1001', amount: 40, currency: 'VES' }],
        }}
      />,
    );

    expect(screen.getByText('registerSession.casheaPending')).toBeInTheDocument();
    expect(screen.getByText('CSH-1001')).toBeInTheDocument();
    expect(screen.getAllByText('Bs. 40.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Bs. 160.00')).toHaveLength(2);
  });

  it('renders settlement totals when the session is null', () => {
    render(
      <SettlementView
        settlement={{ expectedCash: 160, countedCash: 150, difference: -10 }}
        session={null}
      />,
    );

    expect(screen.getByText('registerSession.cerrar')).toBeInTheDocument();
    expect(screen.getByText('Bs. 160.00')).toBeInTheDocument();
    expect(screen.getByText('Bs. 150.00')).toBeInTheDocument();
    expect(screen.queryByText(/Caja/)).not.toBeInTheDocument();
  });
});
