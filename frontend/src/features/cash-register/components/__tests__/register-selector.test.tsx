import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/i18n';
import RegisterSelector from '../register-selector';

const openMutate = vi.fn();

vi.mock('@/features/cash-register/hooks/use-cash-register', () => ({
  useCashRegisters: () => ({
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
  }),
  useOpenRegister: () => ({ mutate: openMutate, isPending: false }),
}));

vi.mock('@/lib/sync/hooks/use-offline', () => ({
  useOffline: () => ({ isOnline: true }),
}));

describe('RegisterSelector occupancy', () => {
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
});
