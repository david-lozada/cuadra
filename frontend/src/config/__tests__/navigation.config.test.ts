import { describe, expect, it } from 'vitest';
import {
  findNavItemForPath,
  navigationConfig,
  navigationGroups,
  platformNavigationGroups,
  tenantNavigationGroups,
} from '../navigation.config';

const EXISTING_PATHS = [
  '/dashboard',
  '/assistant',
  '/suppliers',
  '/purchase-orders',
  '/accounts-payable',
  '/exchange-rates',
  '/products',
  '/categories',
  '/taxes',
  '/batches',
  '/stocks',
  '/customers',
  '/pos',
  '/accounts-receivable',
  '/cash-registers',
  '/reports',
  '/users',
  '/companies',
  '/roles',
  '/admin/organizations',
  '/admin/staff',
  '/admin/users',
  '/admin/plans',
  '/admin/discount-codes',
  '/admin/invites',
  '/admin/approvals',
  '/admin/subscription-payments',
  '/admin/support',
  '/settings',
  '/settings/shortcuts',
  '/settings/payments',
  '/settings/payments/transactions',
  '/billing',
  '/settings/sync/conflicts',
];

describe('navigationGroups', () => {
  it('keeps every existing route', () => {
    const paths = navigationConfig.map((item) => item.path);
    expect(paths).toEqual(expect.arrayContaining(EXISTING_PATHS));
    expect(new Set(paths).size).toBe(EXISTING_PATHS.length);
  });

  it('places Dashboard and Preguntar above the four mockup sections', () => {
    expect(navigationGroups[0]?.key).toBe('main');
    expect(navigationGroups[0]?.label).toBeUndefined();
    expect(navigationGroups[0]?.items.map((item) => item.key)).toEqual([
      'dashboard',
      'assistant',
    ]);
  });

  it('uses the four mockup section labels in order', () => {
    const labeled = navigationGroups.filter((group) => group.label);
    expect(labeled.map((group) => group.key)).toEqual([
      'operaciones',
      'catalogo',
      'finanzas',
      'sistema',
    ]);
    expect(labeled.map((group) => group.label)).toEqual([
      'nav.group.operaciones',
      'nav.group.catalogo',
      'nav.group.finanzas',
      'nav.group.sistema',
    ]);
  });

  it('groups operations, catalog, finance, and system routes as in the mockup', () => {
    const byKey = Object.fromEntries(
      navigationGroups.map((group) => [group.key, group.items.map((item) => item.key)]),
    );

    expect(byKey.operaciones).toEqual(['pos', 'cashRegisters', 'customers']);
    expect(byKey.catalogo).toEqual([
      'products',
      'stocks',
      'categories',
      'batches',
      'taxes',
    ]);
    expect(byKey.finanzas).toEqual([
      'accountsReceivable',
      'accountsPayable',
      'suppliers',
      'purchaseOrders',
      'exchangeRates',
      'reports',
    ]);
    expect(byKey.sistema).toEqual(
      expect.arrayContaining(['users', 'settings']),
    );
    expect(byKey.sistema).not.toContain('adminOrganizations');
  });

  it('keeps platform routes on a separate shell', () => {
    const tenantPaths = tenantNavigationGroups.flatMap((group) =>
      group.items.map((item) => item.path),
    );
    const platformPaths = platformNavigationGroups.flatMap((group) =>
      group.items.map((item) => item.path),
    );
    expect(tenantPaths.some((path) => path.startsWith('/admin'))).toBe(false);
    expect(platformPaths.every((path) => path.startsWith('/admin'))).toBe(true);
    expect(platformPaths).toContain('/admin/support');
  });

  it('preserves role levels and plan feature gates', () => {
    const pos = navigationConfig.find((item) => item.key === 'pos');
    const products = navigationConfig.find((item) => item.key === 'products');
    const users = navigationConfig.find((item) => item.key === 'users');
    const billing = navigationConfig.find((item) => item.key === 'billing');
    const adminOrgs = navigationConfig.find((item) => item.key === 'adminOrganizations');

    expect(pos?.minLevel).toBe(40);
    expect(navigationConfig.find((item) => item.key === 'accountsReceivable')?.minLevel).toBe(40);
    expect(navigationConfig.find((item) => item.key === 'accountsPayable')?.minLevel).toBe(60);
    expect(navigationConfig.find((item) => item.key === 'categories')?.minLevel).toBe(60);
    expect(navigationConfig.find((item) => item.key === 'batches')?.minLevel).toBe(60);
    expect(navigationConfig.find((item) => item.key === 'cashRegisters')?.minLevel).toBe(60);
    expect(navigationConfig.find((item) => item.key === 'transactions')?.minLevel).toBe(60);
    expect(products?.requiredPlan).toBe('basico');
    expect(navigationConfig.find((item) => item.key === 'batches')?.requiredPlan).toBe('negocio');
    expect(navigationConfig.find((item) => item.key === 'reports')?.requiredPlan).toBe('negocio');
    expect(navigationConfig.find((item) => item.key === 'reports')?.minLevel).toBe(60);
    expect(navigationConfig.find((item) => item.key === 'companies')?.requiredPlan).toBe('profesional');
    expect(navigationConfig.find((item) => item.key === 'companies')?.minLevel).toBe(60);
    expect(navigationConfig.find((item) => item.key === 'payments')?.path).toBe('/settings/payments');
    expect(navigationConfig.find((item) => item.key === 'assistant')?.requiredPlan).toBe('profesional');
    expect(navigationConfig.find((item) => item.key === 'assistant')?.minLevel).toBe(60);
    expect(navigationConfig.find((item) => item.key === 'exchangeRates')?.minLevel).toBe(60);
    expect(navigationConfig.find((item) => item.key === 'exchangeRates')?.requiredPlan).toBe('negocio');
    expect(navigationConfig.find((item) => item.key === 'syncConflicts')?.minLevel).toBe(60);
    expect(navigationConfig.find((item) => item.key === 'adminSupport')?.minLevel).toBe(70);
    expect(users?.minLevel).toBe(60);
    expect(billing?.minLevel).toBe(80);
    expect(adminOrgs?.minLevel).toBe(90);
  });

  it('resolves nested settings routes to the most specific nav item', () => {
    expect(findNavItemForPath('/settings/payments')?.key).toBe('payments');
    expect(findNavItemForPath('/settings/payments/transactions')?.key).toBe(
      'transactions',
    );
    expect(findNavItemForPath('/settings')?.key).toBe('settings');
  });
});
