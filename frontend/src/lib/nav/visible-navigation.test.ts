import { describe, expect, it } from 'vitest';
import { filterVisibleGroups } from './visible-navigation';

describe('filterVisibleGroups', () => {
  it('hides tenant modules from platform staff on the platform shell', () => {
    const groups = filterVisibleGroups({
      effectiveRoleSlug: 'master',
      systemRoleSlug: 'master',
      userFeatures: ['products', 'inventory', 'sales'],
      shell: 'platform',
    });
    const paths = groups.flatMap((group) => group.items.map((item) => item.path));
    expect(paths).toContain('/admin/organizations');
    expect(paths).toContain('/admin/staff');
    expect(paths).toContain('/admin/support');
    expect(paths).not.toContain('/pos');
    expect(paths).not.toContain('/products');
    expect(paths).not.toContain('/dashboard');
  });

  it('keeps admin routes off the tenant shell even for platform role slugs', () => {
    const groups = filterVisibleGroups({
      effectiveRoleSlug: 'master',
      systemRoleSlug: 'master',
      userFeatures: ['products'],
      shell: 'tenant',
    });
    const paths = groups.flatMap((group) => group.items.map((item) => item.path));
    expect(paths).not.toContain('/admin/organizations');
    expect(paths).toContain('/dashboard');
  });

  it('filters tenant items by org role and plan features', () => {
    const groups = filterVisibleGroups({
      effectiveRoleSlug: 'employee',
      systemRoleSlug: 'employee',
      userFeatures: [],
      shell: 'tenant',
    });
    const paths = groups.flatMap((group) => group.items.map((item) => item.path));
    expect(paths).toContain('/dashboard');
    expect(paths).toContain('/pos');
    expect(paths).not.toContain('/users');
    expect(paths).not.toContain('/products');
    expect(paths).not.toContain('/billing');
  });

  it('shows Facturación only to executives on the tenant shell', () => {
    const managerPaths = filterVisibleGroups({
      effectiveRoleSlug: 'manager',
      systemRoleSlug: 'employee',
      userFeatures: ['products'],
      shell: 'tenant',
    }).flatMap((group) => group.items.map((item) => item.path));
    const executivePaths = filterVisibleGroups({
      effectiveRoleSlug: 'executive',
      systemRoleSlug: 'employee',
      userFeatures: ['products'],
      shell: 'tenant',
    }).flatMap((group) => group.items.map((item) => item.path));

    expect(managerPaths).not.toContain('/billing');
    expect(executivePaths).toContain('/billing');
  });
});
