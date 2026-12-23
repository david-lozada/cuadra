import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/i18n';
import type { RegisterSession } from '@/features/cash-register/models/cash-register.model';

const sessionQuery = {
  data: null as RegisterSession | Record<string, never> | null,
  isLoading: false,
  isError: false,
};

const cashRegisterState = {
  items: [
    {
      id: 'reg-1',
      name: 'Caja principal',
      code: 'C1',
      isActive: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
};

vi.mock('@/features/cash-register/hooks/use-cash-register', () => ({
  useMyActiveSession: () => sessionQuery,
  useCashRegisters: () => cashRegisterState,
  useOpenRegister: () => ({ mutate: vi.fn(), isPending: false }),
  useCloseRegister: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/lib/sync/hooks/use-offline', () => ({
  useOffline: () => ({ isOnline: true }),
}));

vi.mock('@/hooks/use-hotkey', () => ({
  useHotkey: () => undefined,
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

vi.mock('@/features/settings/payments/hooks/use-payment-accounts', () => ({
  useActivePaymentAccounts: () => ({ data: [], isError: false }),
}));

vi.mock('@/lib/sync/db', () => ({
  localDb: {
    parkedOrders: { count: vi.fn().mockResolvedValue(0) },
    exchangeRateDays: { orderBy: () => ({ last: vi.fn().mockResolvedValue(undefined) }) },
    exchangeRates: { orderBy: () => ({ last: vi.fn().mockResolvedValue(undefined) }) },
    products: { filter: () => ({ first: vi.fn().mockResolvedValue(undefined) }) },
    taxes: { toArray: vi.fn().mockResolvedValue([]) },
  },
}));

vi.mock('@/lib/sync/sync-engine', () => ({
  syncEngine: { on: () => () => undefined },
}));

vi.mock('../components/product-grid', async () => {
  const { forwardRef } = await import('react');
  return {
    ProductGrid: forwardRef(function ProductGrid() {
      return <div>product-grid</div>;
    }),
  };
});

vi.mock('../components/customer-bar', async () => {
  const { forwardRef } = await import('react');
  return {
    CustomerBar: forwardRef(function CustomerBar() {
      return <div>customer-bar</div>;
    }),
  };
});

vi.mock('../components/quick-add-customer', () => ({
  QuickAddCustomer: () => null,
}));

vi.mock('../components/payment-modal', () => ({
  PaymentModal: () => null,
}));

vi.mock('../components/receipt-dialog', () => ({
  ReceiptDialog: () => null,
}));

vi.mock('../components/sale-history', () => ({
  SaleHistory: () => null,
}));

vi.mock('../components/sale-detail-modal', () => ({
  SaleDetailModal: () => null,
}));

vi.mock('../components/parked-orders', () => ({
  ParkedOrders: () => null,
}));

vi.mock('@/features/cash-register/components/close-register-dialog', () => ({
  default: () => null,
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({ effectiveRoleSlug: 'employee' }),
}));

import PosPage from '../pos-page';

const openSession: RegisterSession = {
  id: 'session-1',
  cashRegisterId: 'reg-1',
  userId: 'user-1',
  organizationId: 'org-1',
  initialCash: 100,
  initialCashUsd: 0,
  status: 'open',
  openedAt: '2026-01-01T00:00:00.000Z',
  closedAt: null,
  notes: null,
  cashRegister: { id: 'reg-1', name: 'Caja principal', code: 'C1' },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function renderPos() {
  return render(
    <I18nProvider>
      <PosPage />
    </I18nProvider>,
  );
}

describe('PosPage cash register session', () => {
  beforeEach(() => {
    sessionQuery.data = null;
    sessionQuery.isLoading = false;
    sessionQuery.isError = false;
    cashRegisterState.items = [
      {
        id: 'reg-1',
        name: 'Caja principal',
        code: 'C1',
        isActive: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];
  });

  it.each([
    ['null', null],
    ['malformed empty object', {}],
  ] as const)(
    'treats %s activeSession as closed, auto-opens Seleccionar Caja, and shows Abrir caja actions',
    async (_label, session) => {
      sessionQuery.data = session;
      renderPos();

      expect(await screen.findByRole('heading', { name: 'Seleccionar Caja' })).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: 'Abrir caja', hidden: true }).length).toBeGreaterThanOrEqual(2);
      expect(screen.getByText('Abre una caja antes de cobrar.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Cerrar Caja', hidden: true })).not.toBeInTheDocument();
      expect(screen.queryByText(/Caja:/)).not.toBeInTheDocument();
    },
  );

  it('opens Seleccionar Caja from the toolbar Abrir caja button', async () => {
    sessionQuery.data = null;
    sessionQuery.isError = true;
    const user = userEvent.setup();
    renderPos();

    expect(screen.queryByRole('heading', { name: 'Seleccionar Caja' })).not.toBeInTheDocument();

    const [toolbarOpen] = screen.getAllByRole('button', { name: 'Abrir caja' });
    await user.click(toolbarOpen);

    expect(await screen.findByRole('heading', { name: 'Seleccionar Caja' })).toBeInTheDocument();
  });

  it('opens Seleccionar Caja from the checkout Abrir caja action', async () => {
    sessionQuery.data = {};
    sessionQuery.isError = true;
    const user = userEvent.setup();
    renderPos();

    expect(screen.queryByRole('heading', { name: 'Seleccionar Caja' })).not.toBeInTheDocument();

    const openButtons = screen.getAllByRole('button', { name: 'Abrir caja' });
    await user.click(openButtons[openButtons.length - 1]);

    expect(await screen.findByRole('heading', { name: 'Seleccionar Caja' })).toBeInTheDocument();
  });

  it('renders the register name and close button for a valid active session', () => {
    sessionQuery.data = openSession;
    renderPos();

    expect(screen.getByText('Caja principal')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar Caja' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir caja' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Seleccionar Caja' })).not.toBeInTheDocument();
    expect(screen.queryByText('Abre una caja antes de cobrar.')).not.toBeInTheDocument();
  });
});
