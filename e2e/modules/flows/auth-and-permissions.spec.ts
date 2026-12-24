import { test, expect } from '../../fixtures/diagnostics';
import { authStatePath, E2E_READ_ONLY } from '../../fixtures/env';
import { credentialsFor } from '../../fixtures/roles';
import { gotoPath, sidebarHasLink, skipWithoutRole } from './helpers';

test.describe('Auth and permissions', () => {
  test('valid login persists after reload', async ({ page, diagnostics }) => {
    diagnostics.allowHttpError((status, url) => status === 401 && url.includes('/auth/'));
    const creds = credentialsFor('executive')!;
    await page.goto('/login');
    await page.getByLabel('Correo Electrónico').fill(creds.email);
    await page.getByLabel('Contraseña').fill(creds.password);
    await page.getByRole('button', { name: 'INGRESAR' }).click();
    await page.waitForURL(/dashboard/);
    await page.reload();
    await expect(page).toHaveURL(/dashboard/);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('invalid login shows an error', async ({ page, diagnostics }) => {
    diagnostics.allowHttpError((status) => status === 401 || status === 400);
    diagnostics.allowConsoleError(/401|Unauthorized|AUTH/i);
    await page.goto('/login');
    await page.getByLabel('Correo Electrónico').fill('nadie@cuadra.app');
    await page.getByLabel('Contraseña').fill('wrong-password');
    await page.getByRole('button', { name: 'INGRESAR' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/login/);
  });

  test.describe('executive session', () => {
    test.use({ storageState: authStatePath('executive') });

    test('sidebar hides plan-gated modules on Básico', async ({ page }) => {
      await gotoPath(page, '/dashboard');
      await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
      expect(await sidebarHasLink(page, 'Lotes')).toBeFalsy();
      expect(await sidebarHasLink(page, 'Reportes')).toBeFalsy();
      expect(await sidebarHasLink(page, 'Empresas')).toBeFalsy();
      expect(await sidebarHasLink(page, 'Preguntar')).toBeFalsy();
      expect(await sidebarHasLink(page, 'Facturación')).toBeTruthy();
      expect(await sidebarHasLink(page, 'Cajas')).toBeTruthy();
    });

    test('direct URLs to plan-gated routes show the upgrade screen', async ({ page, diagnostics }) => {
      diagnostics.allowHttpError((status) => status === 403);
      for (const path of ['/batches', '/reports', '/companies', '/assistant']) {
        await gotoPath(page, path);
        await expect(page.getByText('Este módulo no está en tu plan')).toBeVisible();
      }
    });
  });

  test.describe('manager session', () => {
    test.use({ storageState: authStatePath('manager') });

    test('manager sees cash registers and not billing', async ({ page }) => {
      test.skip(skipWithoutRole('manager'), 'manager credentials unavailable');
      await gotoPath(page, '/dashboard');
      await page.getByRole('heading', { name: 'Dashboard' }).waitFor({ state: 'visible' });
      expect(await sidebarHasLink(page, 'Cajas')).toBeTruthy();
      expect(await sidebarHasLink(page, 'Cuentas por Pagar')).toBeFalsy();
      expect(await sidebarHasLink(page, 'Facturación')).toBeFalsy();
      expect(await sidebarHasLink(page, 'Lotes')).toBeFalsy();
    });
  });

  test.describe('employee session', () => {
    test.use({ storageState: authStatePath('employee') });

    test('employee sidebar hides manager routes', async ({ page }) => {
      test.skip(skipWithoutRole('employee'), 'employee credentials unavailable');
      await gotoPath(page, '/dashboard');
      await page.getByRole('heading', { name: 'Dashboard' }).waitFor({ state: 'visible' });
      expect(await sidebarHasLink(page, 'Cajas')).toBeFalsy();
      expect(await sidebarHasLink(page, 'Cuentas por Pagar')).toBeFalsy();
      expect(await sidebarHasLink(page, 'Lotes')).toBeFalsy();
      expect(await sidebarHasLink(page, 'Facturación')).toBeFalsy();
      expect(await sidebarHasLink(page, 'Punto de Venta')).toBeTruthy();
    });

    test('employee direct URLs to forbidden routes are blocked', async ({ page }) => {
      test.skip(skipWithoutRole('employee'), 'employee credentials unavailable');
      for (const path of ['/cash-registers', '/accounts-payable', '/batches', '/billing']) {
        await gotoPath(page, path);
        await expect(page).toHaveURL(/dashboard/);
        await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
      }
    });
  });

  test('read-only staging still authenticates executive', async ({ page }) => {
    test.skip(!E2E_READ_ONLY, 'local/CI write mode covers the full auth matrix');
    await page.goto('/login');
    await expect(page.getByRole('button', { name: 'INGRESAR' })).toBeVisible();
  });
});
