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

describe('SettlementView multi-currency arqueo', () => {
  it('shows inicial, esperado, contado and diferencia for Bs and USD', () => {
    render(
      <SettlementView
        settlement={{
          expectedCash: 180,
          countedCash: 190,
          difference: 10,
          expectedCashUsd: 30,
          countedCashUsd: 28,
          differenceUsd: -2,
        }}
        session={{
          initialCash: 100,
          initialCashUsd: 20,
          openedAt: '2026-12-23T10:00:00.000Z',
          cashRegister: { name: 'Caja 1', code: 'C1' },
        }}
      />,
    );

    expect(screen.getByText('registerSession.bolivares')).toBeInTheDocument();
    expect(screen.getByText('registerSession.dolares')).toBeInTheDocument();
    expect(screen.getByText('Bs. 100.00')).toBeInTheDocument();
    expect(screen.getByText('Bs. 180.00')).toBeInTheDocument();
    expect(screen.getByText('Bs. 190.00')).toBeInTheDocument();
    expect(screen.getByText('+10.00')).toBeInTheDocument();
    expect(screen.getByText('registerSession.sobrante')).toBeInTheDocument();
    expect(screen.getByText('$ 20.00')).toBeInTheDocument();
    expect(screen.getByText('$ 30.00')).toBeInTheDocument();
    expect(screen.getByText('$ 28.00')).toBeInTheDocument();
    expect(screen.getByText('-2.00')).toBeInTheDocument();
    expect(screen.getByText('registerSession.faltante')).toBeInTheDocument();
  });

  it('marks a balanced currency as cuadrado', () => {
    render(
      <SettlementView
        settlement={{
          expectedCash: 160,
          countedCash: 160,
          difference: 0,
          expectedCashUsd: 0,
          countedCashUsd: 0,
          differenceUsd: 0,
        }}
        session={{ initialCash: 100, initialCashUsd: 0, openedAt: '2026-12-23T10:00:00.000Z' }}
      />,
    );

    expect(screen.getAllByText('registerSession.cuadrado')).toHaveLength(2);
  });
});
