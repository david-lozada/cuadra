import { describe, expect, vi, beforeEach, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CustomersPage from '@/features/customers/components/customers-page';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
    locale: 'es',
  }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/features/customers/hooks/use-customers', () => ({
  useCustomers: vi.fn(),
}));

vi.mock('@/features/directory/hooks/use-party-balances', () => ({
  useReceivableBalances: () => ({
    isSuccess: true,
    data: new Map([['c1', { count: 1, balance: 3850 }]]),
  }),
}));

vi.mock('@/features/exchange-rates/services/exchange-rate.service', () => ({
  exchangeRateService: { getLatest: vi.fn().mockResolvedValue({ rateBcvUsd: 112.45 }) },
}));

vi.mock('@/features/directory/hooks/use-customer-activity', () => ({
  useCustomerActivity: () => ({ isLoading: false, isError: false, data: { items: [], total: 0, count: 0 } }),
}));

import { useAuth } from '@/providers/auth-provider';
import { useCustomers } from '@/features/customers/hooks/use-customers';

const mockUseAuth = vi.mocked(useAuth);
const mockUseCustomers = vi.mocked(useCustomers);

const customers = [
  {
    id: 'c1',
    idCardNumber: 'J-41203948-2',
    firstName: 'Distribuidora',
    lastName: 'La Vega C.A.',
    phoneNumber: '0212-555-0148',
    email: 'ventas@lavega.com',
    available: true,
    isWithholdingAgent: true,
    withholdingPercentage: 75,
  },
  {
    id: 'c2',
    idCardNumber: 'V-24819032',
    firstName: 'María Fernanda',
    lastName: 'Rodríguez',
    phoneNumber: '0414-555-9034',
    email: 'mafer.rodriguez@gmail.com',
    available: true,
    isWithholdingAgent: false,
  },
];

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CustomersPage />
    </QueryClientProvider>,
  );
}

describe('CustomersPage directory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'master',
    } as unknown as ReturnType<typeof useAuth>);
    mockUseCustomers.mockReturnValue({
      items: customers,
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: vi.fn(), isPending: false },
    } as unknown as ReturnType<typeof useCustomers>);
  });

  it('renders KPI strip, filters, and customer rows', () => {
    renderPage();
    expect(screen.getByText('customers.subtitle')).toBeInTheDocument();
    expect(screen.getAllByText('Distribuidora La Vega C.A.').length).toBeGreaterThan(0);
    expect(screen.getAllByText('María Fernanda Rodríguez').length).toBeGreaterThan(0);
    expect(screen.getByText('customers.filter.people')).toBeInTheDocument();
  });

  it('opens the detail drawer when a row is selected', () => {
    renderPage();
    fireEvent.click(screen.getAllByText('María Fernanda Rodríguez')[0]);
    expect(screen.getByText('customers.drawer.file')).toBeInTheDocument();
    expect(screen.getByText('directory.whatsapp')).toBeInTheDocument();
  });
});
