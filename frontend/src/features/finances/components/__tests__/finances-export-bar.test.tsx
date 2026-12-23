import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { FinancesExportBar } from '../finances-export-bar';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    tp: (key: string) => key,
    locale: 'es',
  }),
}));

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from '@/providers/auth-provider';

const mockUseAuth = vi.mocked(useAuth);

const barProps = {
  kind: 'receivable' as const,
  rateBcvUsd: null,
  dateFrom: '2026-12-01',
  dateTo: '2026-12-23',
  statementMode: 'accounts' as const,
  onDateFrom: vi.fn(),
  onDateTo: vi.fn(),
  onStatementMode: vi.fn(),
  onExcel: vi.fn(),
  onCsv: vi.fn(),
  onWeekly: vi.fn(),
};

function mockAuth(role: string, planName: string, features: string[]) {
  mockUseAuth.mockReturnValue({
    effectiveRoleSlug: role,
    systemRoleSlug: 'employee',
    currentOrg: {
      plan: { name: planName, features: JSON.stringify(features) },
    },
  } as ReturnType<typeof useAuth>);
}

describe('FinancesExportBar payables tab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows Cuentas por Pagar for a manager on Negocio with purchase_orders', () => {
    mockAuth('manager', 'negocio', ['sales', 'purchase_orders']);
    render(<FinancesExportBar {...barProps} />);
    expect(screen.getByRole('link', { name: 'accountsPayable.title' })).toHaveAttribute(
      'href',
      '/accounts-payable',
    );
  });

  it('hides Cuentas por Pagar from an employee even on Negocio', () => {
    mockAuth('employee', 'negocio', ['sales', 'purchase_orders']);
    render(<FinancesExportBar {...barProps} />);
    expect(screen.queryByRole('link', { name: 'accountsPayable.title' })).not.toBeInTheDocument();
  });

  it('hides Cuentas por Pagar from a manager on Básico', () => {
    mockAuth('manager', 'basico', ['sales', 'purchase_orders']);
    render(<FinancesExportBar {...barProps} />);
    expect(screen.queryByRole('link', { name: 'accountsPayable.title' })).not.toBeInTheDocument();
  });
});
