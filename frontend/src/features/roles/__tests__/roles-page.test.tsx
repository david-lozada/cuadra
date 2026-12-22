import { describe, expect, vi, beforeEach, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import RolesPage from '@/features/roles/components/roles-page';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
    locale: 'es',
  }),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/roles',
}));

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/features/roles/hooks/use-roles', () => ({
  useRoles: vi.fn(),
}));

vi.mock('@/features/users/hooks/use-users', () => ({
  useUsers: vi.fn(),
}));

import { useAuth } from '@/providers/auth-provider';
import { useRoles } from '@/features/roles/hooks/use-roles';
import { useUsers } from '@/features/users/hooks/use-users';

const mockUseAuth = vi.mocked(useAuth);
const mockUseRoles = vi.mocked(useRoles);
const mockUseUsers = vi.mocked(useUsers);

describe('RolesPage', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({
      effectiveRoleSlug: 'master',
    } as ReturnType<typeof useAuth>);
    mockUseRoles.mockReturnValue({
      items: [
        {
          id: 'r-manager',
          name: 'Gerente',
          slug: 'manager',
          type: 'org',
          level: 60,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      loading: false,
      error: null,
      loadItems: vi.fn(),
    });
    mockUseUsers.mockReturnValue({
      items: [
        {
          id: 'u1',
          firstName: 'Carmen',
          lastName: 'Rodríguez',
          userName: 'crodriguez',
          email: 'carmen@example.com',
          idRole: 'r-manager',
          isActive: true,
          role: { id: 'r-manager', name: 'Gerente', slug: 'manager' },
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      isLoading: false,
      create: { mutate: vi.fn(), isPending: false },
      update: { mutate: vi.fn(), isPending: false },
      remove: { mutate: vi.fn(), isPending: false },
    } as unknown as ReturnType<typeof useUsers>);
  });

  it('renders read-only role cards and table columns', () => {
    render(<RolesPage />);
    expect(screen.getAllByText('roles.title').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Gerente').length).toBeGreaterThan(0);
    expect(screen.getAllByText('manager').length).toBeGreaterThan(0);
    expect(screen.getByText('roles.field.members')).toBeInTheDocument();
    expect(screen.queryByText('users.new')).not.toBeInTheDocument();
  });
});
