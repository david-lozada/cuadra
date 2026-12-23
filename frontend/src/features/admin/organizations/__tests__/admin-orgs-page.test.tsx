import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AdminOrgsPage from '@/features/admin/organizations/components/admin-orgs-page';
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
  }),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/lib/api/user-facing-api-error', () => ({
  userFacingApiError: (_err: unknown, fallback: string) => fallback,
}));

vi.mock('@/features/admin/organizations/hooks/use-admin-orgs', () => ({
  useAdminOrgs: vi.fn(),
}));

vi.mock('@/features/admin/organizations/services/admin-orgs.service', () => ({
  adminOrgsService: {
    getById: vi.fn(),
    assignUser: vi.fn(),
    removeUser: vi.fn(),
    changeUserRole: vi.fn(),
    archive: vi.fn(),
    restore: vi.fn(),
  },
}));

vi.mock('@/lib/api/api-client', () => ({
  default: {
    get: vi.fn(),
  },
}));

import { useAdminOrgs } from '@/features/admin/organizations/hooks/use-admin-orgs';
import { adminOrgsService } from '@/features/admin/organizations/services/admin-orgs.service';
import apiClient from '@/lib/api/api-client';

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

const mockUseAdminOrgs = vi.mocked(useAdminOrgs);
const mockGetById = vi.mocked(adminOrgsService.getById);
const mockRemoveUser = vi.mocked(adminOrgsService.removeUser);
const mockArchive = vi.mocked(adminOrgsService.archive);
const mockRestore = vi.mocked(adminOrgsService.restore);
const mockApiGet = vi.mocked(apiClient.get);

function renderAdminOrgsPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
  const result = render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <AdminOrgsPage />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  return { ...result, client, invalidateSpy };
}

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const ROLE_MANAGER_ID = '44444444-4444-4444-8444-444444444444';
const ROLE_EMPLOYEE_ID = '55555555-5555-4555-8555-555555555555';
const ROLE_ADMIN_ID = '66666666-6666-4666-8666-666666666666';

const orgRow = {
  id: ORG_ID,
  name: 'Bodega Centro',
  slug: 'bodega-centro',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  _count: { userMemberships: 1 },
};

const orgDetail = {
  ...orgRow,
  userMemberships: [
    {
      userId: USER_ID,
      organizationId: ORG_ID,
      user: {
        id: USER_ID,
        firstName: 'Ana',
        lastName: 'Pérez',
        userName: 'aperez',
        email: 'ana@example.com',
      },
      role: { id: ROLE_MANAGER_ID, name: 'Gerente', slug: 'manager' },
    },
  ],
};

async function openMembersModal(user: ReturnType<typeof userEvent.setup>) {
  const buttons = screen.getAllByRole('button', {
    name: /admin.organizations.members.title/,
  });
  const desktopButton =
    buttons.find((button) => button.closest('details') == null) ?? buttons[0];
  await user.click(desktopButton);
  if (!screen.queryByRole('dialog')) {
    const details = document.querySelector('details');
    if (details && !details.open) {
      await user.click(details.querySelector('summary')!);
    }
    const mobileButton = screen
      .getAllByRole('button', { name: /admin.organizations.members.title/ })
      .find((button) => button.closest('details') != null);
    if (mobileButton) await user.click(mobileButton);
  }
  await screen.findByRole('dialog');
}

function mockCatalogGets() {
  mockApiGet.mockImplementation(async (url: string) => {
    if (url === '/admin/plans') {
      return { data: { data: [] } };
    }
    if (url === '/admin/users') {
      return { data: { data: [] } };
    }
    if (url === '/admin/roles') {
      return {
        data: {
          data: [
            { id: ROLE_ADMIN_ID, name: 'Admin', slug: 'admin', type: 'system' },
            { id: ROLE_MANAGER_ID, name: 'Gerente', slug: 'manager', type: 'org' },
            { id: ROLE_EMPLOYEE_ID, name: 'Empleado', slug: 'employee', type: 'org' },
          ],
        },
      };
    }
    if (url === '/roles') {
      return Promise.reject({ response: { status: 403 } });
    }
    return { data: { data: [] } };
  });
}

describe('AdminOrgsPage member management', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCatalogGets();
    mockUseAdminOrgs.mockReturnValue({
      items: [orgRow],
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: vi.fn(), isPending: false },
    } as unknown as ReturnType<typeof useAdminOrgs>);
    mockGetById.mockResolvedValue(orgDetail);
  });

  it('loads platform-admin roles so the members role dropdown is populated', async () => {
    const user = userEvent.setup();
    renderAdminOrgsPage();

    await waitFor(() => {
      expect(mockApiGet).toHaveBeenCalledWith('/admin/roles');
    });
    expect(mockApiGet).not.toHaveBeenCalledWith('/roles');

    await openMembersModal(user);
    expect(await screen.findByText(/Ana\s+Pérez/)).toBeInTheDocument();

    const roleSelect = await waitFor(() => {
      const trigger = screen.getAllByRole('combobox').find((el) => el.textContent?.includes('Gerente'));
      expect(trigger).toBeTruthy();
      return trigger!;
    });
    await user.click(roleSelect);
    expect(await screen.findByRole('option', { name: 'Gerente' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Empleado' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Admin' })).not.toBeInTheDocument();
  });

  it('refreshes the member list after a failed remove so stale rows do not linger', async () => {
    const user = userEvent.setup();
    mockRemoveUser.mockRejectedValue({
      response: { status: 404, data: { message: 'ADMIN.MEMBERSHIP_NOT_FOUND' } },
    });
    mockGetById
      .mockResolvedValueOnce(orgDetail)
      .mockResolvedValueOnce({ ...orgDetail, userMemberships: [] });

    renderAdminOrgsPage();
    await openMembersModal(user);
    expect(await screen.findByText(/Ana\s+Pérez/)).toBeInTheDocument();

    const memberRow = screen.getByText(/Ana\s+Pérez/).closest('div.flex');
    const removeButton = memberRow?.querySelector('button:not([role="combobox"])');
    expect(removeButton).toBeTruthy();
    await user.click(removeButton!);

    await waitFor(() => {
      expect(mockGetById).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText('admin.organizations.members.empty')).toBeInTheDocument();
    expect(screen.queryByText(/Ana\s+Pérez/)).not.toBeInTheDocument();
  });
});

describe('AdminOrgsPage archive lifecycle', () => {
  const removeMutate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockCatalogGets();
    mockUseAdminOrgs.mockReturnValue({
      items: [orgRow],
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: removeMutate, isPending: false },
    } as unknown as ReturnType<typeof useAdminOrgs>);
  });

  it('shows archive and hides permanent delete for an active organization', async () => {
    renderAdminOrgsPage();

    expect(
      (await screen.findAllByRole('button', { name: 'admin.organizations.archive' }))
        .length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole('button', { name: 'admin.organizations.permanentDelete' }),
    ).not.toBeInTheDocument();
  });

  it('requires typing cuadra before permanently deleting an archived organization', async () => {
    const user = userEvent.setup();
    mockUseAdminOrgs.mockReturnValue({
      items: [{ ...orgRow, isActive: false, archivedAt: '2026-01-01T00:00:00.000Z' }],
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: removeMutate, isPending: false },
    } as unknown as ReturnType<typeof useAdminOrgs>);

    renderAdminOrgsPage();
    await waitFor(() => {
      expect(mockApiGet).toHaveBeenCalledWith('/admin/plans');
      expect(mockApiGet).toHaveBeenCalledWith('/admin/roles');
      expect(mockApiGet).toHaveBeenCalledWith('/admin/users');
    });
    const deleteButtons = await screen.findAllByRole('button', {
      name: 'admin.organizations.permanentDelete',
    });
    const desktopDelete =
      deleteButtons.find((button) => button.closest('tr') && button.isConnected) ??
      deleteButtons.find((button) => button.isConnected) ??
      deleteButtons[0];
    fireEvent.click(desktopDelete);
    const dialog = await screen.findByRole('dialog');
    const confirmButton = within(dialog).getByRole('button', {
      name: 'admin.organizations.permanentDelete',
    });
    expect(confirmButton).toBeDisabled();

    await user.type(within(dialog).getByPlaceholderText('cuadra'), 'cuadra');
    expect(confirmButton).toBeEnabled();
    await user.click(confirmButton);
    expect(removeMutate).toHaveBeenCalledWith(ORG_ID, expect.any(Object));
  });

  it('invalidates every adminOrgs query after a successful archive', async () => {
    mockArchive.mockResolvedValue({ ...orgRow, isActive: false, archivedAt: '2026-01-02T00:00:00.000Z' });
    const { invalidateSpy } = renderAdminOrgsPage();

    const archiveButtons = await screen.findAllByRole('button', {
      name: 'admin.organizations.archive',
    });
    const desktopArchive =
      archiveButtons.find((button) => button.closest('tr') && button.isConnected) ??
      archiveButtons.find((button) => button.isConnected) ??
      archiveButtons[0];
    fireEvent.click(desktopArchive);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'admin.organizations.archive' }));

    await waitFor(() => {
      expect(mockArchive).toHaveBeenCalledWith(ORG_ID);
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['adminOrgs'] });
    });
  });

  it('invalidates every adminOrgs query after a successful restore', async () => {
    mockUseAdminOrgs.mockReturnValue({
      items: [{ ...orgRow, isActive: false, archivedAt: '2026-01-01T00:00:00.000Z' }],
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: removeMutate, isPending: false },
    } as unknown as ReturnType<typeof useAdminOrgs>);
    mockRestore.mockResolvedValue({ ...orgRow, isActive: true, archivedAt: null });
    const { invalidateSpy } = renderAdminOrgsPage();

    const restoreButtons = await screen.findAllByRole('button', {
      name: 'admin.organizations.restore',
    });
    const desktopRestore =
      restoreButtons.find((button) => button.closest('tr') && button.isConnected) ??
      restoreButtons.find((button) => button.isConnected) ??
      restoreButtons[0];
    fireEvent.click(desktopRestore);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'admin.organizations.restore' }));

    await waitFor(() => {
      expect(mockRestore).toHaveBeenCalledWith(ORG_ID);
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['adminOrgs'] });
    });
  });

  it('invalidates adminOrgs queries when archive fails because the cache was stale', async () => {
    mockArchive.mockRejectedValue({
      response: { status: 409, data: { message: 'ADMIN.ORG_ALREADY_ARCHIVED' } },
    });
    const { invalidateSpy } = renderAdminOrgsPage();

    const archiveButtons = await screen.findAllByRole('button', {
      name: 'admin.organizations.archive',
    });
    const desktopArchive =
      archiveButtons.find((button) => button.closest('tr') && button.isConnected) ??
      archiveButtons.find((button) => button.isConnected) ??
      archiveButtons[0];
    fireEvent.click(desktopArchive);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'admin.organizations.archive' }));

    await waitFor(() => {
      expect(mockArchive).toHaveBeenCalledWith(ORG_ID);
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['adminOrgs'] });
    });
  });

  it('invalidates adminOrgs queries when restore fails because the cache was stale', async () => {
    mockUseAdminOrgs.mockReturnValue({
      items: [{ ...orgRow, isActive: false, archivedAt: '2026-01-01T00:00:00.000Z' }],
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: removeMutate, isPending: false },
    } as unknown as ReturnType<typeof useAdminOrgs>);
    mockRestore.mockRejectedValue({
      response: { status: 400, data: { message: 'ADMIN.ORG_NOT_ARCHIVED_FOR_RESTORE' } },
    });
    const { invalidateSpy } = renderAdminOrgsPage();

    const restoreButtons = await screen.findAllByRole('button', {
      name: 'admin.organizations.restore',
    });
    const desktopRestore =
      restoreButtons.find((button) => button.closest('tr') && button.isConnected) ??
      restoreButtons.find((button) => button.isConnected) ??
      restoreButtons[0];
    fireEvent.click(desktopRestore);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'admin.organizations.restore' }));

    await waitFor(() => {
      expect(mockRestore).toHaveBeenCalledWith(ORG_ID);
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['adminOrgs'] });
    });
  });
});
