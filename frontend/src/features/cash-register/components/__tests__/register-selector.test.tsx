import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { I18nProvider } from '@/i18n';
import RegisterSelector from '../register-selector';

const openMutate = vi.fn();

const cashRegisterState = {
  items: [
    {
      id: 'reg-free',
      name: 'Caja libre',
      code: 'C1',
      isActive: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'reg-busy',
      name: 'Caja ocupada',
      code: 'C2',
      isActive: true,
      occupied: true,
      occupiedBy: { id: 'user-2', name: 'Ana Pérez' },
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
};

vi.mock('@/features/cash-register/hooks/use-cash-register', () => ({
  useCashRegisters: () => cashRegisterState,
  useOpenRegister: () => ({ mutate: openMutate, isPending: false }),
}));

vi.mock('@/lib/sync/hooks/use-offline', () => ({
  useOffline: () => ({ isOnline: true }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from '@/providers/auth-provider';

const mockUseAuth = vi.mocked(useAuth);

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

describe('RegisterSelector occupancy', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'manager',
    } as ReturnType<typeof useAuth>);
    cashRegisterState.items = [
      {
        id: 'reg-free',
        name: 'Caja libre',
        code: 'C1',
        isActive: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'reg-busy',
        name: 'Caja ocupada',
        code: 'C2',
        isActive: true,
        occupied: true,
        occupiedBy: { id: 'user-2', name: 'Ana Pérez' },
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];
  });

  it('shows an occupied badge and blocks opening another cashier register', async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <RegisterSelector open onSuccess={vi.fn()} />
      </I18nProvider>,
    );

    expect(screen.getByText('Ocupada')).toBeInTheDocument();
    expect(screen.getByText(/Ana Pérez/)).toBeInTheDocument();

    const occupied = screen.getByRole('button', { name: /Caja ocupada/i });
    expect(occupied).toBeDisabled();

    await user.click(occupied);
    await user.click(screen.getByRole('button', { name: 'Abrir Caja' }));
    expect(openMutate).not.toHaveBeenCalled();
  });

  it('links to cash register setup when no registers are configured', () => {
    cashRegisterState.items = [];
    render(
      <I18nProvider>
        <RegisterSelector open onSuccess={vi.fn()} />
      </I18nProvider>,
    );

    expect(screen.getByText('No hay cajas registradas')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /cajas/i })).toHaveAttribute('href', '/cash-registers');
  });

  it('labels opening cash separately for Bolívares and Dólares', () => {
    render(
      <I18nProvider>
        <RegisterSelector open onSuccess={vi.fn()} />
      </I18nProvider>,
    );

    expect(screen.getByLabelText('Fondo Inicial en Bolívares (Bs.)')).toBeInTheDocument();
    expect(screen.getByLabelText('Fondo Inicial en Dólares (USD $)')).toBeInTheDocument();
  });

  it('asks an employee to contact a manager instead of linking to cash registers', () => {
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'employee',
    } as ReturnType<typeof useAuth>);
    cashRegisterState.items = [];
    render(
      <I18nProvider>
        <RegisterSelector open onSuccess={vi.fn()} />
      </I18nProvider>,
    );

    expect(screen.getByText('No hay cajas registradas')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /cajas/i })).not.toBeInTheDocument();
    expect(
      screen.getByText('Pide a un gerente que configure una caja para poder abrir el punto de venta.'),
    ).toBeInTheDocument();
  });
});
