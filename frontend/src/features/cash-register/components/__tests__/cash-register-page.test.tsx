import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TooltipProvider } from '@/components/ui/tooltip';
import CashRegisterPage from '../cash-register-page';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    tp: (key: string) => key,
    locale: 'es',
  }),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/hooks/use-plan-level', () => ({
  usePlanLevel: () => true,
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/features/cash-register/hooks/use-cash-register', () => ({
  useCashRegisters: () => ({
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
    isLoading: false,
    create: { mutate: vi.fn(), isPending: false },
    update: { mutate: vi.fn(), isPending: false },
    remove: { mutate: vi.fn(), isPending: false },
  }),
}));

import { useAuth } from '@/providers/auth-provider';

const mockUseAuth = vi.mocked(useAuth);

function renderPage() {
  return render(
    <TooltipProvider>
      <CashRegisterPage />
    </TooltipProvider>,
  );
}

describe('CashRegisterPage delete permission', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lets a manager edit registers without showing Delete', () => {
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'manager',
    } as ReturnType<typeof useAuth>);

    renderPage();

    expect(screen.getAllByText('Caja principal').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: 'common.edit' }).length).toBeGreaterThan(0);
    expect(screen.queryAllByRole('button', { name: 'common.delete' })).toHaveLength(0);
  });

  it('lets an executive delete registers', () => {
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'executive',
    } as ReturnType<typeof useAuth>);

    renderPage();

    expect(screen.getAllByRole('button', { name: 'common.delete' }).length).toBeGreaterThan(0);
  });
});
