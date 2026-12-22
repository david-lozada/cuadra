import { describe, expect, vi, beforeEach, it } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import UsersPage from '@/features/users/components/users-page';

function renderUsersPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <UsersPage />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
    locale: 'es',
  }),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/users',
}));

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

vi.mock('sileo', () => ({
  sileo: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/features/users/hooks/use-users', () => ({
  useUsers: vi.fn(),
}));

vi.mock('@/features/roles/hooks/use-roles', () => ({
  useRoles: vi.fn(),
}));

vi.mock('@/features/companies/services/company.service', () => ({
  companyService: {
    getMine: vi.fn().mockResolvedValue([
      { id: 'co-a', name: 'Empresa A', taxId: 'J-1', isDefault: true },
      { id: 'co-b', name: 'Empresa B', taxId: 'J-2', isDefault: false },
    ]),
  },
}));

import { useAuth } from '@/providers/auth-provider';
import { useUsers } from '@/features/users/hooks/use-users';
import { useRoles } from '@/features/roles/hooks/use-roles';

const mockUseAuth = vi.mocked(useAuth);
const mockUseUsers = vi.mocked(useUsers);
const mockUseRoles = vi.mocked(useRoles);

const sampleUsers = [
  {
    id: 'u1',
    firstName: 'Carmen',
    lastName: 'Rodríguez',
    userName: 'crodriguez',
    email: 'carmen@example.com',
    idRole: 'r-manager',
    isActive: true,
    lastLogin: null,
    role: { id: 'r-manager', name: 'Gerente', slug: 'manager', level: 60 },
    companies: [
      { id: 'co-a', name: 'Empresa A' },
      { id: 'co-b', name: 'Empresa B' },
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'u2',
    firstName: 'Miguel',
    lastName: 'Torres',
    userName: 'mtorres',
    email: '',
    idRole: 'r-employee',
    isActive: false,
    lastLogin: null,
    role: { id: 'r-employee', name: 'Empleado', slug: 'employee', level: 40 },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

const sampleRoles = [
  {
    id: 'r-manager',
    name: 'Gerente',
    slug: 'manager',
    type: 'org',
    level: 60,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'r-employee',
    name: 'Empleado',
    slug: 'employee',
    type: 'org',
    level: 40,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

describe('UsersPage', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({
      user: { id: 'master-1' },
      effectiveRoleSlug: 'master',
      systemRoleSlug: 'master',
      currentOrg: { id: 'o1', name: 'Default Organization', slug: 'default', plan: null, subscriptionStatus: 'inactive', subscriptionExpiresAt: null },
    } as ReturnType<typeof useAuth>);
    mockUseUsers.mockReturnValue({
      items: sampleUsers,
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: vi.fn(), isPending: false },
    } as unknown as ReturnType<typeof useUsers>);
    mockUseRoles.mockReturnValue({
      items: sampleRoles,
      loading: false,
      error: null,
      loadItems: vi.fn(),
    });
  });

  it('renders role cards, user rows, and last access dashes', () => {
    renderUsersPage();
    expect(screen.getAllByText('users.title').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Gerente').length).toBeGreaterThan(0);
    expect(screen.getByText('Carmen Rodríguez')).toBeInTheDocument();
    expect(screen.getByText('@crodriguez')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('filters users when a role card is selected', () => {
    renderUsersPage();
    fireEvent.click(screen.getByRole('button', { name: /Gerente/i }));
    expect(screen.getByText('Carmen Rodríguez')).toBeInTheDocument();
    expect(screen.queryByText('Miguel Torres')).not.toBeInTheDocument();
  });

  it('opens the centered edit modal with the danger zone', () => {
    renderUsersPage();
    fireEvent.click(screen.getAllByLabelText('common.edit')[0]);
    expect(screen.getByText('users.edit')).toBeInTheDocument();
    expect(screen.getByText('users.delete')).toBeInTheDocument();
    expect(screen.getByText('users.removeHint')).toBeInTheDocument();
    expect(screen.getAllByText('users.permanentDelete').length).toBeGreaterThan(0);
  });

  it('shows assigned company badges and pre-populates them on edit', async () => {
    renderUsersPage();
    expect(screen.getAllByText('Empresa A').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Empresa B').length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByLabelText('common.edit')[0]);
    expect(screen.getAllByText('users.assignedCompanies').length).toBeGreaterThan(0);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Empresa A/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });
  });

  it('shows the invite-by-email action for managers and executives', () => {
    renderUsersPage();
    expect(screen.getByText('users.invite')).toBeInTheDocument();
    expect(screen.getByText('users.invitesTab')).toBeInTheDocument();
  });

  it('hides edit and delete for peers a manager cannot manage', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'mgr-1' },
      effectiveRoleSlug: 'manager',
      systemRoleSlug: 'employee',
      currentOrg: { id: 'o1', name: 'Default Organization', slug: 'default', plan: null, subscriptionStatus: 'inactive', subscriptionExpiresAt: null },
    } as ReturnType<typeof useAuth>);
    renderUsersPage();
    expect(screen.getAllByLabelText('common.edit')).toHaveLength(1);
    expect(screen.queryByLabelText('users.delete')).not.toBeInTheDocument();
  });
});
