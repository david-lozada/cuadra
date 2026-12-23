import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AdminUsersPage from '@/features/admin/users/components/admin-users-page';
import { TooltipProvider } from '@/components/ui/tooltip';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
    locale: 'es',
  }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({
    systemRoleSlug: 'master',
    user: { id: 'master-1' },
  }),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/lib/api/user-facing-api-error', () => ({
  userFacingApiError: (_err: unknown, fallback: string) => fallback,
}));

vi.mock('@/features/admin/users/hooks/use-admin-users', () => ({
  useAdminUsers: vi.fn(),
}));

vi.mock('@/features/admin/users/services/admin-users.service', () => ({
  adminUsersService: {
    resetPassword: vi.fn(),
    archive: vi.fn(),
    restore: vi.fn(),
  },
}));

vi.mock('@/lib/api/api-client', () => ({
  default: {
    get: vi.fn(),
  },
}));

vi.mock('@/features/support-access/services/support-access.service', () => ({
  supportAccessService: {
    listActiveGrants: vi.fn(),
  },
}));

import { useAdminUsers } from '@/features/admin/users/hooks/use-admin-users';
import { adminUsersService } from '@/features/admin/users/services/admin-users.service';
import apiClient from '@/lib/api/api-client';
import { supportAccessService } from '@/features/support-access/services/support-access.service';
import { sileo } from 'sileo';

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

const mockUseAdminUsers = vi.mocked(useAdminUsers);
const mockResetPassword = vi.mocked(adminUsersService.resetPassword);
const mockApiGet = vi.mocked(apiClient.get);
const mockListActiveGrants = vi.mocked(supportAccessService.listActiveGrants);

const USER_A = {
  id: 'user-a',
  firstName: 'Ana',
  lastName: 'Pérez',
  userName: 'aperez',
  email: 'ana@example.com',
  idRole: 'role-employee',
  isActive: false,
  archivedAt: '2026-01-01T00:00:00.000Z',
  mustChangePassword: false,
  role: { id: 'role-employee', name: 'Empleado', slug: 'employee', type: 'org' },
};

const USER_B = {
  id: 'user-b',
  firstName: 'Luis',
  lastName: 'Gómez',
  userName: 'lgomez',
  email: 'luis@example.com',
  idRole: 'role-employee',
  isActive: false,
  archivedAt: '2026-01-02T00:00:00.000Z',
  mustChangePassword: false,
  role: { id: 'role-employee', name: 'Empleado', slug: 'employee', type: 'org' },
};

const USER_ACTIVE = {
  id: 'user-a',
  firstName: 'Ana',
  lastName: 'Pérez',
  userName: 'aperez',
  email: 'ana@example.com',
  idRole: 'role-employee',
  isActive: true,
  archivedAt: null,
  mustChangePassword: false,
  role: { id: 'role-employee', name: 'Empleado', slug: 'employee', type: 'org' },
};

const removeMutate = vi.fn();
const updateMutate = vi.fn();

function renderAdminUsersPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
  const result = render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <AdminUsersPage />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  return { ...result, client, invalidateSpy };
}

function getDesktopRow(rowName: string) {
  const matches = screen.getAllByText(rowName);
  const tableCell = matches.find((el) => el.closest('tr'));
  const row = tableCell?.closest('tr');
  if (!row) {
    throw new Error(`Desktop row not found for ${rowName}`);
  }
  return row;
}

async function waitForPageReady() {
  await waitFor(() => {
    expect(mockApiGet).toHaveBeenCalledWith('/admin/roles');
    expect(mockApiGet).toHaveBeenCalledWith('/admin/orgs?isActive=all');
    expect(mockListActiveGrants).toHaveBeenCalled();
  });
}

async function clickRowAction(rowName: string, action: string) {
  await waitForPageReady();
  await waitFor(() => {
    const button = within(getDesktopRow(rowName)).getByRole('button', { name: action });
    expect(button.isConnected).toBe(true);
  });
  fireEvent.click(within(getDesktopRow(rowName)).getByRole('button', { name: action }));
}

async function openPermanentDelete(rowName: string) {
  await clickRowAction(rowName, 'admin.users.permanentDelete');
  return screen.findByRole('dialog');
}

function getConfirmButton(dialog: HTMLElement) {
  return within(dialog).getByRole('button', { name: 'admin.users.permanentDelete' });
}

function mockCatalogGets() {
  mockApiGet.mockImplementation(async (url: string) => {
    if (url === '/admin/roles') {
      return {
        data: {
          data: [
            { id: 'role-employee', name: 'Empleado', slug: 'employee', type: 'org' },
          ],
        },
      };
    }
    if (url === '/admin/orgs?isActive=all') {
      return { data: { data: [] } };
    }
    return { data: { data: [] } };
  });
}

describe('AdminUsersPage permanent delete confirmation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCatalogGets();
    mockListActiveGrants.mockResolvedValue([]);
    mockUseAdminUsers.mockReturnValue({
      items: [USER_A, USER_B],
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: updateMutate, isPending: false },
      remove: { mutate: removeMutate, isPending: false },
    } as unknown as ReturnType<typeof useAdminUsers>);
  });

  it('shows the customer users heading and subtitle', async () => {
    renderAdminUsersPage();
    await waitForPageReady();

    expect(screen.getByText('admin.users.title')).toBeInTheDocument();
    expect(screen.getByText('admin.users.subtitle')).toBeInTheDocument();
  });

  it('keeps the permanent delete confirm button disabled until cuadra is typed', async () => {
    const user = userEvent.setup();
    renderAdminUsersPage();

    const dialog = await openPermanentDelete('Ana Pérez');
    const confirmButton = getConfirmButton(dialog);
    const input = within(dialog).getByPlaceholderText('cuadra');

    expect(confirmButton).toBeDisabled();

    await user.type(input, 'delete');
    expect(confirmButton).toBeDisabled();

    await user.clear(input);
    await user.type(input, '  Cuadra  ');
    expect(confirmButton).toBeEnabled();
  });

  it('calls permanent delete only after the typed confirmation matches', async () => {
    const user = userEvent.setup();
    renderAdminUsersPage();

    const dialog = await openPermanentDelete('Ana Pérez');
    const confirmButton = getConfirmButton(dialog);

    await user.click(confirmButton);
    expect(removeMutate).not.toHaveBeenCalled();

    await user.type(within(dialog).getByPlaceholderText('cuadra'), 'cuadra');
    await user.click(confirmButton);

    expect(removeMutate).toHaveBeenCalledTimes(1);
    expect(removeMutate.mock.calls[0][0]).toBe('user-a');
  });

  it('resets the typed confirmation when the dialog closes and reopens', async () => {
    const user = userEvent.setup();
    renderAdminUsersPage();

    const dialog = await openPermanentDelete('Ana Pérez');
    await user.type(within(dialog).getByPlaceholderText('cuadra'), 'cuadra');
    expect(getConfirmButton(dialog)).toBeEnabled();

    await user.click(within(dialog).getByRole('button', { name: 'common.cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const reopened = await openPermanentDelete('Ana Pérez');
    expect(within(reopened).getByPlaceholderText('cuadra')).toHaveValue('');
    expect(getConfirmButton(reopened)).toBeDisabled();
  });

  it('resets the typed confirmation when switching the target user', async () => {
    const user = userEvent.setup();
    renderAdminUsersPage();

    const firstDialog = await openPermanentDelete('Ana Pérez');
    await user.type(within(firstDialog).getByPlaceholderText('cuadra'), 'cuadra');
    await user.click(within(firstDialog).getByRole('button', { name: 'common.cancel' }));

    const secondDialog = await openPermanentDelete('Luis Gómez');
    expect(within(secondDialog).getByPlaceholderText('cuadra')).toHaveValue('');
    expect(getConfirmButton(secondDialog)).toBeDisabled();
  });

  it('still saves a non-permanent deactivation from the edit form', async () => {
    mockUseAdminUsers.mockReturnValue({
      items: [USER_ACTIVE],
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: updateMutate, isPending: false },
      remove: { mutate: removeMutate, isPending: false },
    } as unknown as ReturnType<typeof useAdminUsers>);
    const user = userEvent.setup();
    renderAdminUsersPage();

    await clickRowAction('Ana Pérez', 'common.edit');
    expect(await screen.findByText('admin.users.edit')).toBeInTheDocument();
    await user.click(screen.getByRole('switch'));
    await user.click(screen.getByRole('button', { name: 'common.save' }));

    await waitFor(() => {
      expect(updateMutate).toHaveBeenCalledTimes(1);
    });
    expect(updateMutate.mock.calls[0][0]).toMatchObject({
      id: 'user-a',
      data: { isActive: false },
    });
  });
});

describe('AdminUsersPage reset password', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCatalogGets();
    mockListActiveGrants.mockResolvedValue([]);
    mockUseAdminUsers.mockReturnValue({
      items: [USER_ACTIVE],
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: vi.fn(), isPending: false },
    } as unknown as ReturnType<typeof useAdminUsers>);
  });

  it('shows the reset password action and confirmation dialog', async () => {
    renderAdminUsersPage();

    await clickRowAction('Ana Pérez', 'admin.users.resetPassword');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('admin.users.resetPasswordConfirm')).toBeInTheDocument();
  });

  it('calls the reset API and shows success feedback', async () => {
    mockResetPassword.mockResolvedValue(undefined);
    renderAdminUsersPage();

    await clickRowAction('Ana Pérez', 'admin.users.resetPassword');
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'admin.users.resetPassword' }));

    await waitFor(() => {
      expect(mockResetPassword).toHaveBeenCalledWith('user-a');
    });
    expect(sileo.success).toHaveBeenCalledWith({
      description: 'admin.users.resetPasswordSent',
    });
  });

  it('shows error feedback when the reset API fails', async () => {
    mockResetPassword.mockRejectedValue(new Error('fail'));
    renderAdminUsersPage();

    await clickRowAction('Ana Pérez', 'admin.users.resetPassword');
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'admin.users.resetPassword' }));

    await waitFor(() => {
      expect(mockResetPassword).toHaveBeenCalledWith('user-a');
    });
    expect(sileo.success).not.toHaveBeenCalled();
  });
});

describe('AdminUsersPage archive lifecycle', () => {
  const mockArchive = vi.mocked(adminUsersService.archive);

  beforeEach(() => {
    vi.clearAllMocks();
    mockCatalogGets();
    mockListActiveGrants.mockResolvedValue([]);
    mockUseAdminUsers.mockReturnValue({
      items: [USER_ACTIVE],
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: vi.fn(), isPending: false },
    } as unknown as ReturnType<typeof useAdminUsers>);
  });

  it('shows archive as the primary action and hides permanent delete for active users', async () => {
    renderAdminUsersPage();
    await waitForPageReady();

    expect(
      within(getDesktopRow('Ana Pérez')).getByRole('button', { name: 'admin.users.archive' }),
    ).toBeInTheDocument();
    expect(
      within(getDesktopRow('Ana Pérez')).queryByRole('button', {
        name: 'admin.users.permanentDelete',
      }),
    ).not.toBeInTheDocument();
  });

  it('archives a user after confirmation and invalidates adminUsers queries', async () => {
    mockArchive.mockResolvedValue(USER_ACTIVE);
    const { invalidateSpy } = renderAdminUsersPage();

    await clickRowAction('Ana Pérez', 'admin.users.archive');
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'admin.users.archive' }));

    await waitFor(() => {
      expect(mockArchive).toHaveBeenCalledWith('user-a');
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['adminUsers'] });
    });
  });

  it('restores an archived user and invalidates adminUsers queries', async () => {
    const mockRestore = vi.mocked(adminUsersService.restore);
    mockUseAdminUsers.mockReturnValue({
      items: [USER_A],
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: vi.fn(), isPending: false },
    } as unknown as ReturnType<typeof useAdminUsers>);
    mockRestore.mockResolvedValue(USER_ACTIVE);
    const { invalidateSpy } = renderAdminUsersPage();

    await clickRowAction('Ana Pérez', 'admin.users.restore');
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'admin.users.restore' }));

    await waitFor(() => {
      expect(mockRestore).toHaveBeenCalledWith('user-a');
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['adminUsers'] });
    });
  });
});
