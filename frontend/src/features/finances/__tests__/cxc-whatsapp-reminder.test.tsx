import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
    effectiveRoleSlug: 'employee',
    systemRoleSlug: 'employee',
    currentOrg: { name: 'Bodega Centro', plan: { name: 'basico', features: '[]' } },
  }),
}));

import { useFinancesData } from '../hooks/use-finances-data';

const mockData = vi.mocked(useFinancesData);

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

const pending: FinanceRow = {
  id: 'ar-2',
  amount: 4860,
  credit: 0,
  balance: 4860,
  issueDate: daysAgo(40),
  dueDate: daysAgo(10),
  status: 0,
  partyId: 'c2',
  partyName: 'Panadería San José',
  partyTaxId: 'J-1',
  partyPhone: null,
  documentCode: 'FAC-001291',
};

describe('CxC WhatsApp reminder', () => {
  beforeEach(() => {
    mockData.mockReturnValue({
      kind: 'receivable',
      receivables: [pending],
      payables: [],
      rows: [pending],
      counterpartTotal: 0,
      showCounterpart: false,
      rateBcvUsd: 112.45,
      isLoading: false,
      isError: false,
      registerPayment: { mutate: vi.fn(), isPending: false },
    } as unknown as ReturnType<typeof useFinancesData>);
  });

  it('shows Recordar por WhatsApp on pending or overdue rows and asks for a phone when missing', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <FinancesWorkspace kind="receivable" />
      </TooltipProvider>,
    );

    const remind = screen.getByRole('button', { name: 'finances.reminder.whatsapp' });
    expect(remind).toBeEnabled();
    await user.click(remind);
    expect(screen.getByLabelText('finances.reminder.phoneLabel')).toBeInTheDocument();
  });
});
