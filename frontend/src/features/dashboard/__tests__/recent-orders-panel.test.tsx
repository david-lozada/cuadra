import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RecentOrdersPanel } from '../components/recent-orders-panel';

vi.mock('@/i18n', () => ({
  useI18n: () => ({ t: (k: string) => k, tp: (k: string) => k }),
}));

describe('RecentOrdersPanel', () => {
  it('omits the internal database id column', () => {
    render(
      <RecentOrdersPanel
        orders={[
          {
            id: 'db-internal-99',
            code: 'PO-12',
            date: '2026-12-01T00:00:00.000Z',
            amount: 80,
            supplierName: 'Distribuidora Norte',
          },
        ]}
      />,
    );

    expect(screen.queryByText('#')).not.toBeInTheDocument();
    expect(screen.queryByText('db-internal-99')).not.toBeInTheDocument();
    expect(screen.getByText('PO-12')).toBeInTheDocument();
  });

  it('formats amounts in bolivares instead of dollars', () => {
    render(
      <RecentOrdersPanel
        orders={[
          {
            id: 'db-internal-99',
            code: 'PO-12',
            date: '2026-12-01T00:00:00.000Z',
            amount: 80,
            supplierName: 'Distribuidora Norte',
          },
        ]}
      />,
    );

    expect(screen.getByText(/Bs\.\s*80,00/)).toBeInTheDocument();
    expect(screen.queryByText('$80.00')).not.toBeInTheDocument();
  });
});
