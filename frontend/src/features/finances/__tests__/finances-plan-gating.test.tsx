import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { FinancesWorkspace } from '../components/finances-workspace';
import type { AccountsReceivable } from '@/features/accounts-receivable/models/accounts-receivable.model';
import type { AccountsPayable } from '@/features/accounts-payable/models/accounts-payable.model';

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
  sileo: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/hooks/use-plan-level', () => ({
  usePlanLevel: vi.fn(),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/features/accounts-receivable/services/accounts-receivable.service', () => ({
  accountsReceivableService: {
    getAll: vi.fn(),
    registerPayment: vi.fn(),
  },
}));

vi.mock('@/features/accounts-payable/services/accounts-payable.service', () => ({
  accountsPayableService: {
    getAll: vi.fn(),
    registerPayment: vi.fn(),
  },
}));

vi.mock('@/features/customers/services/customer.service', () => ({
  customerService: { getAll: vi.fn() },
}));

vi.mock('@/features/suppliers/services/supplier.service', () => ({
  supplierService: { getAll: vi.fn() },
}));

vi.mock('@/features/exchange-rates/services/exchange-rate.service', () => ({
  exchangeRateService: { getLatest: vi.fn() },
}));

vi.mock('@/features/settings/payments/hooks/use-payment-accounts', () => ({
  useActivePaymentAccounts: () => ({ data: [], isError: false }),
}));

import { usePlanLevel } from '@/hooks/use-plan-level';
import { useAuth } from '@/providers/auth-provider';
import { accountsReceivableService } from '@/features/accounts-receivable/services/accounts-receivable.service';
import { accountsPayableService } from '@/features/accounts-payable/services/accounts-payable.service';
import { customerService } from '@/features/customers/services/customer.service';
import { supplierService } from '@/features/suppliers/services/supplier.service';
import { exchangeRateService } from '@/features/exchange-rates/services/exchange-rate.service';

const mockUsePlanLevel = vi.mocked(usePlanLevel);
const mockUseAuth = vi.mocked(useAuth);
const mockReceivables = vi.mocked(accountsReceivableService.getAll);
const mockPayables = vi.mocked(accountsPayableService.getAll);
const mockCustomers = vi.mocked(customerService.getAll);
const mockSuppliers = vi.mocked(supplierService.getAll);
const mockRate = vi.mocked(exchangeRateService.getLatest);

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

const receivable: AccountsReceivable = {
  id: 'ar-1',
  amount: 7420,
  credit: 0,
  balance: 7420,
  issueDate: daysAgo(40),
  dueDate: daysAgo(23),
  status: 0,
  createdAt: daysAgo(40),
  saleId: 's1',
  saleCode: 'FAC-001284',
  customerId: 'c1',
  customerName: 'Abasto El Rosal',
};

const payable: AccountsPayable = {
  id: 'ap-1',
  amount: 22610.9,
  credit: 0,
  balance: 22610.9,
  issueDate: daysAgo(20),
  dueDate: daysAgo(5),
  status: 0,
  createdAt: daysAgo(20),
  purchaseOrderId: 'po1',
  purchaseOrderCode: 'OC-001',
  supplierId: 'sup1',
  supplierName: 'Distribuidora Andina',
};

function renderWorkspace(kind: 'receivable' | 'payable') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <FinancesWorkspace kind={kind} />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('FinancesWorkspace plan gating', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'manager',
      systemRoleSlug: 'employee',
      currentOrg: {
        plan: {
          name: 'negocio',
          features: JSON.stringify(['sales', 'purchase_orders', 'inventory']),
        },
      },
    } as ReturnType<typeof useAuth>);
    mockReceivables.mockResolvedValue([receivable]);
    mockPayables.mockResolvedValue([payable]);
    mockCustomers.mockResolvedValue([
      {
        id: 'c1',
        idCardNumber: 'J-40123456-7',
        phoneNumber: '04141234567',
      } as Awaited<ReturnType<typeof customerService.getAll>>[number],
    ]);
    mockSuppliers.mockResolvedValue([
      {
        id: 'sup1',
        companyName: 'Distribuidora Andina',
        taxId: 'J-30999888-1',
        phoneNumber: '04149876543',
        taxWithholdingAgent: false,
        available: true,
        createdAt: daysAgo(20),
        updatedAt: daysAgo(20),
      },
    ]);
    mockRate.mockResolvedValue({ rateBcvUsd: 112.45 } as Awaited<ReturnType<typeof exchangeRateService.getLatest>>);
  });

  it('en Plan Básico carga CXC sin consultar cuentas por pagar ni mostrar Error al cargar CXC', async () => {
    mockUsePlanLevel.mockReturnValue(false);
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'manager',
      systemRoleSlug: 'employee',
      currentOrg: {
        plan: {
          name: 'basico',
          features: JSON.stringify(['sales', 'purchase_orders', 'inventory']),
        },
      },
    } as ReturnType<typeof useAuth>);
    mockPayables.mockRejectedValue({ response: { status: 403, data: { code: 'PLAN.UPGRADE_REQUIRED' } } });

    renderWorkspace('receivable');

    expect(await screen.findByText('Abasto El Rosal')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'accountsPayable.title' })).not.toBeInTheDocument();
    expect(screen.queryByText('accountsReceivable.error.load')).not.toBeInTheDocument();
    expect(screen.getByText('finances.chart.titleReceivable')).toBeInTheDocument();
    expect(screen.queryByText('finances.chart.title')).not.toBeInTheDocument();
    expect(screen.queryByText('finances.chart.paid')).not.toBeInTheDocument();
    expect(screen.queryByText(/finances.total.openPayable/)).not.toBeInTheDocument();
    expect(mockReceivables).toHaveBeenCalled();
    expect(mockPayables).not.toHaveBeenCalled();
    expect(mockRate).toHaveBeenCalled();
  });

  it('en Plan Negocio consulta CxC y CxP y muestra el panel de comparación', async () => {
    mockUsePlanLevel.mockReturnValue(true);

    renderWorkspace('receivable');

    expect(await screen.findByText('Abasto El Rosal')).toBeInTheDocument();
    await waitFor(() => {
      expect(mockPayables).toHaveBeenCalled();
    });
    expect(mockReceivables).toHaveBeenCalled();
    expect(screen.getByText('finances.chart.title')).toBeInTheDocument();
    expect(screen.getByText('finances.chart.paid')).toBeInTheDocument();
    expect(screen.getByText(/finances.total.openPayable/)).toBeInTheDocument();
    expect(screen.queryByText('accountsReceivable.error.load')).not.toBeInTheDocument();
  });

  it('en Cuentas por pagar un fallo de la query principal muestra el error de carga CXP', async () => {
    mockUsePlanLevel.mockReturnValue(true);
    mockPayables.mockRejectedValue(new Error('network'));

    renderWorkspace('payable');

    expect(await screen.findByText('accountsPayable.error.load')).toBeInTheDocument();
    expect(screen.queryByText('Distribuidora Andina')).not.toBeInTheDocument();
    expect(mockPayables).toHaveBeenCalled();
  });

  it('en Plan Negocio un employee carga CXC sin consultar cuentas por pagar', async () => {
    mockUsePlanLevel.mockReturnValue(true);
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'employee',
      systemRoleSlug: 'employee',
      currentOrg: {
        plan: {
          name: 'negocio',
          features: JSON.stringify(['sales', 'purchase_orders', 'inventory']),
        },
      },
    } as ReturnType<typeof useAuth>);

    renderWorkspace('receivable');

    expect(await screen.findByText('Abasto El Rosal')).toBeInTheDocument();
    expect(screen.queryByText('accountsReceivable.error.load')).not.toBeInTheDocument();
    expect(mockReceivables).toHaveBeenCalled();
    expect(mockPayables).not.toHaveBeenCalled();
    expect(screen.queryByRole('link', { name: 'accountsPayable.title' })).not.toBeInTheDocument();
  });
});
