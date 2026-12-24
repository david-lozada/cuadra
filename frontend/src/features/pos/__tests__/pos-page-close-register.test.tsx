import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/i18n';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import type { CloseRegisterResult, RegisterSession } from '@/features/cash-register/models/cash-register.model';

const sessionQuery = {
  data: null as RegisterSession | null,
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

const closeMutate = vi.fn();

vi.mock('@/features/cash-register/hooks/use-cash-register', () => ({
  useMyActiveSession: () => sessionQuery,
  useCashRegisters: () => cashRegisterState,
  useOpenRegister: () => ({ mutate: vi.fn(), isPending: false }),
  useCloseRegister: () => ({ mutate: closeMutate, isPending: false }),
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

const closeResult: CloseRegisterResult = {
  session: { ...openSession, status: 'closed', closedAt: '2026-01-01T18:00:00.000Z' },
  settlement: {
    id: 'settlement-1',
    sessionId: 'session-1',
    expectedCash: 160,
    countedCash: 160,
    difference: 0,
    expectedCashUsd: 0,
    countedCashUsd: 0,
    differenceUsd: 0,
    closedById: 'user-1',
    notes: null,
    closedAt: '2026-01-01T18:00:00.000Z',
  },
};

function renderPos() {
  return render(
    <I18nProvider>
      <ErrorBoundary>
        <PosPage />
      </ErrorBoundary>
    </I18nProvider>,
  );
}

describe('PosPage close cash register', () => {
  beforeEach(() => {
    sessionQuery.data = openSession;
    sessionQuery.isLoading = false;
    sessionQuery.isError = false;
    closeMutate.mockReset();
    closeMutate.mockImplementation((_vars, options?: { onSuccess?: (result: CloseRegisterResult) => void }) => {
      options?.onSuccess?.(closeResult);
    });
  });

  it('closes an open register from POS without crashing when the active session becomes null', async () => {
    const user = userEvent.setup();
    const { rerender } = renderPos();

    expect(screen.getByRole('button', { name: 'Cerrar Caja' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cerrar Caja' }));

    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Efectivo Contado en Bolívares (Bs.)'), '160');
    await user.type(within(dialog).getByLabelText('Efectivo Contado en Dólares (USD $)'), '0');
    await user.click(within(dialog).getByRole('button', { name: 'Cerrar Caja' }));

    expect(closeMutate).toHaveBeenCalled();
    expect(screen.getByText('Caja principal (C1)')).toBeInTheDocument();

    sessionQuery.data = null;
    rerender(
      <I18nProvider>
        <ErrorBoundary>
          <PosPage />
        </ErrorBoundary>
      </I18nProvider>,
    );

    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
    expect(screen.queryByText(/can't access property "cashRegister"/i)).not.toBeInTheDocument();
    expect(screen.getByText('Caja principal (C1)')).toBeInTheDocument();
    expect(screen.getByText('Bs. 100.00')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Seleccionar Caja' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cerrar' }));

    expect(await screen.findByRole('heading', { name: 'Seleccionar Caja' })).toBeInTheDocument();
    expect(screen.getByText('Abre una caja antes de cobrar.')).toBeInTheDocument();
  });
});
