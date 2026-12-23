import { describe, expect, it } from 'vitest';
import { filterVisibleGroups } from './visible-navigation';

const BASICO_FEATURES = [
  'sales',
  'inventory',
  'customers',
  'products',
  'suppliers',
  'purchase_orders',
];
const NEGOCIO_FEATURES = [...BASICO_FEATURES, 'basic_reports', 'export'];
const PROFESIONAL_FEATURES = [...NEGOCIO_FEATURES, 'advanced_reports', 'multiple_orgs'];

function tenantPaths(planName: string, userFeatures: string[], role = 'executive') {
  return filterVisibleGroups({
    effectiveRoleSlug: role,
    systemRoleSlug: 'employee',
    userFeatures,
    shell: 'tenant',
    planName,
  }).flatMap((group) => group.items.map((item) => item.path));
}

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

  it('shows the support inbox to platform support staff', () => {
    const groups = filterVisibleGroups({
      effectiveRoleSlug: 'support',
      systemRoleSlug: 'support',
      userFeatures: [],
      shell: 'platform',
    });
    const paths = groups.flatMap((group) => group.items.map((item) => item.path));
    expect(paths).toEqual(['/admin/support']);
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
    expect(paths).not.toContain('/accounts-payable');
    expect(paths).not.toContain('/categories');
    expect(paths).not.toContain('/batches');
    expect(paths).not.toContain('/cash-registers');
    expect(paths).not.toContain('/settings/payments/transactions');
  });

  it('hides manager-only admin modules from employees even on Profesional', () => {
    const paths = tenantPaths('profesional', PROFESIONAL_FEATURES, 'employee');
    expect(paths).toContain('/pos');
    expect(paths).toContain('/accounts-receivable');
    expect(paths).not.toContain('/accounts-payable');
    expect(paths).not.toContain('/categories');
    expect(paths).not.toContain('/batches');
    expect(paths).not.toContain('/cash-registers');
    expect(paths).not.toContain('/settings/payments/transactions');
    expect(paths).not.toContain('/assistant');
    expect(paths).not.toContain('/exchange-rates');
    expect(paths).not.toContain('/settings/sync/conflicts');
  });

  it('shows Preguntar, Tasas and Conflictos to a manager on Profesional', () => {
    const paths = tenantPaths('profesional', PROFESIONAL_FEATURES, 'manager');
    expect(paths).toContain('/assistant');
    expect(paths).toContain('/exchange-rates');
    expect(paths).toContain('/settings/sync/conflicts');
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

  it('hides Negocio and Profesional modules from the Básico sidebar', () => {
    const paths = tenantPaths('basico', BASICO_FEATURES);
    expect(paths).toContain('/products');
    expect(paths).toContain('/purchase-orders');
    expect(paths).toContain('/suppliers');
    expect(paths).toContain('/accounts-receivable');
    expect(paths).toContain('/settings/payments');
    expect(paths).not.toContain('/batches');
    expect(paths).not.toContain('/exchange-rates');
    expect(paths).not.toContain('/reports');
    expect(paths).not.toContain('/companies');
    expect(paths).not.toContain('/assistant');
    expect(paths).not.toContain('/settings/payments/transactions');
  });

  it('shows Negocio modules and still hides Profesional-only items', () => {
    const paths = tenantPaths('negocio', NEGOCIO_FEATURES);
    expect(paths).toContain('/batches');
    expect(paths).toContain('/exchange-rates');
    expect(paths).toContain('/reports');
    expect(paths).toContain('/purchase-orders');
    expect(paths).not.toContain('/companies');
    expect(paths).not.toContain('/assistant');
    expect(paths).not.toContain('/settings/payments/transactions');
  });

  it('shows every tenant module on Profesional', () => {
    const paths = tenantPaths('profesional', PROFESIONAL_FEATURES);
    expect(paths).toContain('/batches');
    expect(paths).toContain('/reports');
    expect(paths).toContain('/companies');
    expect(paths).toContain('/assistant');
    expect(paths).toContain('/settings/payments/transactions');
  });

  it('lets platform master see every tenant module regardless of plan', () => {
    const paths = filterVisibleGroups({
      effectiveRoleSlug: 'executive',
      systemRoleSlug: 'master',
      userFeatures: [],
      shell: 'tenant',
      planName: 'basico',
    }).flatMap((group) => group.items.map((item) => item.path));
    expect(paths).toContain('/batches');
    expect(paths).toContain('/reports');
    expect(paths).toContain('/companies');
    expect(paths).toContain('/assistant');
    expect(paths).toContain('/settings/payments/transactions');
  });
});
