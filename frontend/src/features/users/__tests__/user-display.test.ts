import { describe, expect, it } from 'vitest';
import {
  countUsersByRole,
  formatLastAccess,
  mergeRolesWithUsers,
  userInitials,
} from '@/features/users/lib/user-display';
import type { User } from '@/features/users/models/user.model';
import type { Role } from '@/features/roles/models/role.model';

const users: User[] = [
  {
    id: 'u1',
    firstName: 'Carmen',
    lastName: 'Rodríguez',
    userName: 'crodriguez',
    email: 'carmen@example.com',
    idRole: 'r1',
    isActive: true,
    lastLogin: '2026-12-22T08:12:00.000Z',
    role: { id: 'r1', name: 'Gerente', slug: 'manager', level: 60 },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'u2',
    firstName: 'Luis',
    lastName: 'Martínez',
    userName: 'lmartinez',
    email: '',
    idRole: 'r2',
    isActive: false,
    lastLogin: null,
    role: { id: 'r2', name: 'Empleado', slug: 'employee', level: 40 },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

describe('user-display', () => {
  it('builds initials from first and last name', () => {
    expect(userInitials(users[0])).toBe('CR');
  });

  it('counts members per role id', () => {
    expect(countUsersByRole(users)).toEqual({ r1: 1, r2: 1 });
  });

  it('renders an em dash when lastLogin is missing', () => {
    expect(formatLastAccess(null, 'es', { today: 'Hoy', yesterday: 'Ayer' })).toBe('—');
  });

  it('adds roles that appear on users but not in the catalog', () => {
    const roles: Role[] = [
      {
        id: 'r1',
        name: 'Gerente',
        slug: 'manager',
        type: 'org',
        level: 60,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];
    const merged = mergeRolesWithUsers(roles, users);
    expect(merged.map((role) => role.slug)).toEqual(['manager', 'employee']);
  });
});
