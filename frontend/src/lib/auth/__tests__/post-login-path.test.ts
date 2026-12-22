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

const tenantExec: User = {
  ...platformMaster,
  id: '2',
  userName: 'demo',
  email: 'demo@cuadra.app',
  kind: 'tenant',
  role: { id: 'role-employee', name: 'Empleado', slug: 'employee' },
};

describe('postLoginPath', () => {
  it('sends detached platform staff to the admin panel', () => {
    expect(postLoginPath(platformMaster, [])).toBe('/admin/organizations');
  });

  it('sends a tenant user with one org to the dashboard', () => {
    expect(
      postLoginPath(tenantExec, [
        { id: 'org-1', name: 'Default', slug: 'default', plan: null, role: 'executive' },
      ]),
    ).toBe('/dashboard');
  });
});
