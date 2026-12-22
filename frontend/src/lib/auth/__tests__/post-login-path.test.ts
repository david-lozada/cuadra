import { describe, expect, it } from 'vitest';
import { postLoginPath } from '../post-login-path';
import type { User } from '@/features/auth/models/auth.model';

const platformMaster: User = {
  id: '1',
  firstName: 'Pat',
  lastName: 'Form',
  userName: 'glozada',
  email: 'admin@cuadra.app',
  idRole: 'role-master',
  kind: 'platform',
  isActive: true,
  mustChangePassword: false,
  role: { id: 'role-master', name: 'Master', slug: 'master' },
};

const platformSupport: User = {
  ...platformMaster,
  id: '3',
  userName: 'support',
  email: 'support@cuadra.app',
  role: { id: 'role-support', name: 'Support', slug: 'support' },
};

const tenantExec: User = {
  ...platformMaster,
  id: '2',
  userName: 'demo',
  email: 'demo@cuadra.app',
  kind: 'tenant',
  role: { id: 'role-employee', name: 'Empleado', slug: 'employee' },
};

describe('postLoginPath', () => {
  it('sends platform staff to the admin panel', () => {
    expect(postLoginPath(platformMaster, [])).toBe('/admin/organizations');
  });

  it('sends platform support to the platform home', () => {
    expect(postLoginPath(platformSupport, [])).toBe('/admin');
  });

  it('sends a tenant user with one org to the dashboard', () => {
    expect(
      postLoginPath(tenantExec, [
        { id: 'org-1', name: 'Default', slug: 'default', plan: null, role: 'executive' },
      ]),
    ).toBe('/dashboard');
  });

  it('sends a tenant user with multiple orgs to the picker', () => {
    expect(
      postLoginPath(tenantExec, [
        { id: 'org-1', name: 'Default', slug: 'default', plan: null, role: 'executive' },
        { id: 'org-2', name: 'Other', slug: 'other', plan: null, role: 'employee' },
      ]),
    ).toBe('/org-picker');
  });
});
