import { describe, expect, it } from 'vitest';
import { AdminUser } from '@/features/admin/users/models/admin-user.model';
import {
  customerDisplayName,
  filterSupportCustomers,
} from '../lib/filter-support-customers';

const ANA: AdminUser = {
  id: 'user-a',
  firstName: 'Ana',
  lastName: 'Pérez',
  userName: 'aperez',
  email: 'ana@example.com',
  idRole: 'role-employee',
  isActive: true,
  mustChangePassword: false,
};

const LUIS: AdminUser = {
  id: 'user-b',
  firstName: 'Luis',
  lastName: 'Gómez',
  userName: 'lgomez',
  email: 'luis.gomez@cuadra.test',
  idRole: 'role-employee',
  isActive: true,
  mustChangePassword: false,
};

describe('filterSupportCustomers', () => {
  const users = [ANA, LUIS];

  it('returns every customer when the query is empty', () => {
    expect(filterSupportCustomers(users, '  ')).toEqual(users);
  });

  it('filters by customer name', () => {
    expect(filterSupportCustomers(users, 'pérez').map((user) => user.id)).toEqual(['user-a']);
    expect(filterSupportCustomers(users, 'ana pérez').map((user) => user.id)).toEqual(['user-a']);
  });

  it('filters by customer email', () => {
    expect(filterSupportCustomers(users, 'luis.gomez@').map((user) => user.id)).toEqual(['user-b']);
  });

  it('returns an empty list when no customer matches', () => {
    expect(filterSupportCustomers(users, 'nobody@missing.test')).toEqual([]);
  });

  it('builds a full display name', () => {
    expect(customerDisplayName(ANA)).toBe('Ana Pérez');
  });
});
