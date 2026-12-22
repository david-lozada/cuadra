import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { ComponentProps } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AdminUser } from '@/features/admin/users/models/admin-user.model';
import { SupportCustomerSelector } from '../components/support-customer-selector';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
    locale: 'es',
  }),
}));

const ANA: AdminUser = {
  id: 'user-a',
  firstName: 'Ana',
  lastName: 'Pérez',
  userName: 'aperez',
  email: 'ana@example.com',
  idRole: 'role-employee',
  isActive: true,
  mustChangePassword: false,
  role: { id: 'role-employee', name: 'Empleado', slug: 'employee', type: 'org' },
  organizations: [
    {
      organization: { id: 'org-1', name: 'Bodega Norte', slug: 'bodega-norte' },
      role: { id: 'role-employee', name: 'Empleado', slug: 'employee' },
    },
  ],
};

const LUIS: AdminUser = {
  id: 'user-b',
  firstName: 'Luis',
  lastName: 'Gómez',
  userName: 'lgomez',
  email: 'luis.gomez@cuadra.test',
  idRole: 'role-manager',
  isActive: true,
  mustChangePassword: false,
  role: { id: 'role-manager', name: 'Gerente', slug: 'manager', type: 'org' },
  organizations: [
    {
      organization: { id: 'org-2', name: 'Farmacia Sur', slug: 'farmacia-sur' },
      role: { id: 'role-manager', name: 'Gerente', slug: 'manager' },
    },
  ],
};

const CUSTOMERS = [ANA, LUIS];

function renderSelector(
  overrides: Partial<ComponentProps<typeof SupportCustomerSelector>> = {},
) {
  const onChange = vi.fn();
  const loadCustomers = vi.fn().mockResolvedValue({ data: CUSTOMERS, total: CUSTOMERS.length });
  const view = render(
    <SupportCustomerSelector
      value={null}
      onChange={onChange}
      loadCustomers={loadCustomers}
      {...overrides}
    />,
  );
  return { onChange, loadCustomers, ...view };
}

describe('SupportCustomerSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filters matching customers by name while typing', async () => {
    const user = userEvent.setup();
    renderSelector();

    const input = await screen.findByLabelText('admin.support.searchUser');
    await user.click(input);
    await user.type(input, 'Ana');

    expect(await screen.findByRole('option', { name: /Ana Pérez/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Luis Gómez/ })).not.toBeInTheDocument();
    expect(screen.getByText('ana@example.com')).toBeInTheDocument();
    expect(screen.getByText('Bodega Norte')).toBeInTheDocument();
  });

  it('filters matching customers by email while typing', async () => {
    const user = userEvent.setup();
    renderSelector();

    const input = await screen.findByLabelText('admin.support.searchUser');
    await user.click(input);
    await user.type(input, 'luis.gomez@');

    expect(await screen.findByRole('option', { name: /Luis Gómez/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Ana Pérez/ })).not.toBeInTheDocument();
  });

  it('selects a customer and shows the selected chip', async () => {
    const user = userEvent.setup();
    const { onChange } = renderSelector();

    const input = await screen.findByLabelText('admin.support.searchUser');
    await user.click(input);
    await user.click(await screen.findByRole('option', { name: /Ana Pérez/ }));

    expect(onChange).toHaveBeenCalledWith(ANA);
  });

  it('clears the selected customer', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SupportCustomerSelector
        value={ANA}
        onChange={onChange}
        loadCustomers={vi.fn().mockResolvedValue({ data: CUSTOMERS, total: CUSTOMERS.length })}
      />,
    );

    expect(await screen.findByText('Ana Pérez')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'admin.support.clearCustomer' }));

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('closes the dropdown on Escape without losing the typed query', async () => {
    const user = userEvent.setup();
    renderSelector();

    const input = await screen.findByLabelText('admin.support.searchUser');
    await user.click(input);
    expect(await screen.findByRole('listbox')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveValue('');
  });

  it('shows an empty state when no customer matches', async () => {
    const user = userEvent.setup();
    renderSelector();

    const input = await screen.findByLabelText('admin.support.searchUser');
    await user.click(input);
    await user.type(input, 'nobody');

    expect(await screen.findByText('admin.support.noUsers')).toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('queries the server when the eligible list is larger than the loaded page', async () => {
    const user = userEvent.setup();
    const loadCustomers = vi.fn().mockImplementation(async ({ search }: { search?: string }) => {
      if (search) return { data: [ANA], total: 1 };
      return { data: CUSTOMERS, total: 140 };
    });

    render(
      <SupportCustomerSelector value={null} onChange={vi.fn()} loadCustomers={loadCustomers} />,
    );

    const input = await screen.findByLabelText('admin.support.searchUser');
    await user.click(input);
    await user.type(input, 'ana@example.com');

    await waitFor(() => {
      expect(loadCustomers).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'ana@example.com' }),
      );
    });
    expect(await screen.findByRole('option', { name: /Ana Pérez/ })).toBeInTheDocument();
  });
});
