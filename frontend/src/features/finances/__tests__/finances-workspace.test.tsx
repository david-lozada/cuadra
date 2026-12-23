import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { FinancesWorkspace } from '../components/finances-workspace';
import type { FinanceRow } from '../models/finance-row.model';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string, p: Record<string, string>) => `${k}:${Object.values(p).join(',')}`,
    locale: 'es',
  }),
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('../hooks/use-finances-data', () => ({
  useFinancesData: vi.fn(),
}));

vi.mock('@/features/settings/payments/hooks/use-payment-accounts', () => ({
  useActivePaymentAccounts: () => ({ data: [], isError: false }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({
    effectiveRoleSlug: 'manager',
    systemRoleSlug: 'employee',
    currentOrg: {
      plan: {
        name: 'negocio',
        features: JSON.stringify(['sales', 'purchase_orders']),
      },
    },
  }),
}));

import { useFinancesData } from '../hooks/use-finances-data';

const mockData = vi.mocked(useFinancesData);

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function daysAhead(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

const overdue: FinanceRow = {
  id: 'ar-1',
  amount: 7420,
  credit: 0,
  balance: 7420,
  issueDate: daysAgo(40),
  dueDate: daysAgo(23),
  status: 0,
  partyId: 'c1',
  partyName: 'Abasto El Rosal',
  partyTaxId: 'J-40123456-7',
  partyPhone: '04141234567',
  documentCode: 'FAC-001284',
};

const dueSoon: FinanceRow = {
  ...overdue,
  id: 'ar-2',
  partyName: 'Panadería San José',
  balance: 4860,
  dueDate: daysAhead(3),
  documentCode: 'FAC-001291',
};

describe('FinancesWorkspace', () => {
  beforeEach(() => {
    mockData.mockReturnValue({
      kind: 'receivable',
      receivables: [overdue, dueSoon],
      payables: [],
      rows: [overdue, dueSoon],
      counterpartTotal: 22610.9,
      showCounterpart: true,
      rateBcvUsd: 112.45,
      isLoading: false,
      isError: false,
      registerPayment: { mutate: vi.fn(), isPending: false },
    } as unknown as ReturnType<typeof useFinancesData>);
  });

  it('renders aging buckets, cashflow, and overdue actions from live rows', () => {
    render(
      <TooltipProvider>
        <FinancesWorkspace kind="receivable" />
      </TooltipProvider>,
    );
    expect(screen.getByText('finances.bucket.overdue')).toBeInTheDocument();
    expect(screen.getByText('finances.bucket.dueSoon')).toBeInTheDocument();
    expect(screen.getByText('finances.bucket.current')).toBeInTheDocument();
    expect(screen.getByText('finances.chart.title')).toBeInTheDocument();
    expect(screen.getByText('Abasto El Rosal')).toBeInTheDocument();
    expect(screen.getByText('J-40123456-7')).toBeInTheDocument();
    expect(screen.getByText('accountsReceivable.abonoTitle')).toBeInTheDocument();
    expect(screen.getByText('PDF')).toBeInTheDocument();
    expect(screen.getByText('Excel')).toBeInTheDocument();
    expect(screen.getByText('CSV')).toBeInTheDocument();
  });
});
