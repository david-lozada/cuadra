import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/i18n';
import { TooltipProvider } from '@/components/ui/tooltip';
import AdminPlansPage from '@/features/admin/plans/components/admin-plans-page';

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({
    systemRoleSlug: 'master',
  }),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/lib/api/user-facing-api-error', () => ({
  userFacingApiError: (_err: unknown, fallback: string) => fallback,
}));

const updateMutate = vi.fn();

vi.mock('@/features/admin/plans/hooks/use-admin-plans', () => ({
  useAdminPlans: () => ({
    items: [
      {
        id: 'plan-1',
        name: 'basico',
        label: 'Básico',
        amount: 1200,
        annualAmount: 12000,
        currency: 'usd',
        interval: 'monthly',
        features: '["basic_auth","multi_currency","legacy_pos"]',
        maxUsers: 2,
        maxCashRegisters: 1,
        isActive: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    isLoading: false,
    create: { mutate: vi.fn(), isPending: false },
    update: { mutate: updateMutate, isPending: false },
    remove: { mutate: vi.fn(), isPending: false },
  }),
}));

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

vi.stubGlobal('ResizeObserver', ResizeObserverStub);
HTMLElement.prototype.hasPointerCapture = () => false;
HTMLElement.prototype.setPointerCapture = () => {};
HTMLElement.prototype.releasePointerCapture = () => {};
Element.prototype.scrollIntoView = () => {};

function renderPage() {
  return render(
    <I18nProvider>
      <TooltipProvider>
        <AdminPlansPage />
      </TooltipProvider>
    </I18nProvider>,
  );
}

describe('AdminPlansPage drawer', () => {
  beforeEach(() => {
    updateMutate.mockReset();
  });

  it('renders human-readable currency, interval, and dollar amounts in the table', () => {
    renderPage();

    expect(screen.getAllByText('12.00 USD').length).toBeGreaterThan(0);
    expect(screen.getAllByText('120.00 USD').length).toBeGreaterThan(0);
    expect(screen.getAllByText('USD').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Mensual').length).toBeGreaterThan(0);
    expect(screen.queryByText('admin.plans.currency.usd')).not.toBeInTheDocument();
    expect(screen.queryByText('admin.plans.interval.monthly')).not.toBeInTheDocument();
    expect(screen.queryByText('1200')).not.toBeInTheDocument();
  });

  it('opens the edit drawer with dollar inputs and feature checkboxes instead of raw JSON', async () => {
    const user = userEvent.setup();
    renderPage();

    const editButtons = screen.getAllByRole('button', { name: 'Editar' });
    await user.click(editButtons[0]);

    expect(await screen.findByText('Editar Plan')).toBeInTheDocument();
    expect(screen.getByDisplayValue('12.00')).toBeInTheDocument();
    expect(screen.getByDisplayValue('120.00')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('1200')).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue('["basic_auth","multi_currency","legacy_pos"]')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Autenticación básica')).toBeChecked();
    expect(screen.getByLabelText('Multi-moneda y BCV')).toBeChecked();
    expect(screen.getByLabelText('Función adicional: legacy_pos')).toBeChecked();
    expect(screen.getByLabelText('Inventario')).not.toBeChecked();
    expect(screen.queryByText('admin.plans.currency.usd')).not.toBeInTheDocument();
    expect(screen.queryByText('admin.plans.interval.lifetime')).not.toBeInTheDocument();
  });

  it('saves edited dollar amounts as integer cents and keeps unknown features', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getAllByRole('button', { name: 'Editar' })[0]);
    const amountInput = await screen.findByDisplayValue('12.00');
    await user.clear(amountInput);
    await user.type(amountInput, '15.50');
    await user.click(screen.getByLabelText('Inventario'));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(updateMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'plan-1',
        data: expect.objectContaining({
          amount: 1550,
          annualAmount: 12000,
          features: expect.stringContaining('legacy_pos'),
        }),
      }),
      expect.any(Object),
    );
    const payload = updateMutate.mock.calls[0][0].data.features as string;
    expect(JSON.parse(payload)).toEqual(
      expect.arrayContaining(['basic_auth', 'multi_currency', 'legacy_pos', 'inventory']),
    );
  });
});
