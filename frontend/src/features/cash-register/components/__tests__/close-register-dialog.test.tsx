import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/i18n';
import type { CloseRegisterResult, RegisterSession } from '@/features/cash-register/models/cash-register.model';

const sessionQuery = {
  data: null as RegisterSession | null,
};

const closeMutate = vi.fn();

vi.mock('@/features/cash-register/hooks/use-cash-register', () => ({
  useMyActiveSession: () => sessionQuery,
  useCloseRegister: () => ({ mutate: closeMutate, isPending: false }),
}));

vi.mock('@/lib/sync/hooks/use-offline', () => ({
  useOffline: () => ({ isOnline: true }),
}));

import CloseRegisterDialog from '../close-register-dialog';

const openSession: RegisterSession = {
  id: 'session-1',
  cashRegisterId: 'reg-1',
  userId: 'user-1',
  organizationId: 'org-1',
  initialCash: 100,
  initialCashUsd: 20,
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
    expectedCashUsd: 25,
    countedCashUsd: 25,
    differenceUsd: 0,
    closedById: 'user-1',
    notes: null,
    closedAt: '2026-01-01T18:00:00.000Z',
  },
};

function renderDialog(onClose = vi.fn(), onSuccess = vi.fn()) {
  return render(
    <I18nProvider>
      <CloseRegisterDialog open onClose={onClose} onSuccess={onSuccess} />
    </I18nProvider>,
  );
}

describe('CloseRegisterDialog', () => {
  beforeEach(() => {
    sessionQuery.data = openSession;
    closeMutate.mockReset();
    closeMutate.mockImplementation((_vars, options?: { onSuccess?: (result: CloseRegisterResult) => void }) => {
      options?.onSuccess?.(closeResult);
    });
  });

  it('separates counted cash into Bolívares and Dólares and sends both amounts', async () => {
    const user = userEvent.setup();
    renderDialog();

    expect(screen.getByLabelText('Efectivo Contado en Bolívares (Bs.)')).toBeInTheDocument();
    expect(screen.getByLabelText('Efectivo Contado en Dólares (USD $)')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Efectivo Contado en Bolívares (Bs.)'), '160');
    await user.type(screen.getByLabelText('Efectivo Contado en Dólares (USD $)'), '25');
    await user.click(screen.getByRole('button', { name: 'Cerrar Caja' }));

    expect(closeMutate).toHaveBeenCalledWith(
      { sessionId: 'session-1', countedCash: 160, countedCashUsd: 25, notes: undefined },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it('allows zero counted cash in either currency', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.type(screen.getByLabelText('Efectivo Contado en Bolívares (Bs.)'), '0');
    await user.type(screen.getByLabelText('Efectivo Contado en Dólares (USD $)'), '0');
    await user.click(screen.getByRole('button', { name: 'Cerrar Caja' }));

    expect(closeMutate).toHaveBeenCalledWith(
      { sessionId: 'session-1', countedCash: 0, countedCashUsd: 0, notes: undefined },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it('keeps the settlement view after close when the active session query becomes null', async () => {
    const user = userEvent.setup();
    const { rerender } = renderDialog();

    expect(screen.getByText(/Caja: Caja principal/)).toBeInTheDocument();

    await user.type(screen.getByLabelText('Efectivo Contado en Bolívares (Bs.)'), '160');
    await user.type(screen.getByLabelText('Efectivo Contado en Dólares (USD $)'), '25');
    await user.click(screen.getByRole('button', { name: 'Cerrar Caja' }));

    expect(screen.getByText('Caja principal (C1)')).toBeInTheDocument();
    expect(screen.getByText('Bs. 100.00')).toBeInTheDocument();
    expect(screen.getByText('$ 20.00')).toBeInTheDocument();

    sessionQuery.data = null;
    rerender(
      <I18nProvider>
        <CloseRegisterDialog open onClose={vi.fn()} onSuccess={vi.fn()} />
      </I18nProvider>,
    );

    expect(screen.queryByText(/can't access property/i)).not.toBeInTheDocument();
    expect(screen.getByText('Caja principal (C1)')).toBeInTheDocument();
    expect(screen.getByText('Bs. 100.00')).toBeInTheDocument();
    expect(screen.getByText('$ 20.00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeInTheDocument();
  });
});
