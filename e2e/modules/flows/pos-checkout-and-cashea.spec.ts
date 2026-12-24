import { test, expect } from '../../fixtures/diagnostics';
import { apiGet, apiLogin, apiSend } from '../../fixtures/api';
import { authStatePath, runPrefix } from '../../fixtures/env';
import { credentialsFor } from '../../fixtures/roles';
import { gotoPath, skipIfReadOnly } from './helpers';

async function ensureRegister(page: import('@playwright/test').Page, request: import('@playwright/test').APIRequestContext) {
  const creds = credentialsFor('executive')!;
  const session = await apiLogin(request, creds.email, creds.password, true);
  const token = session.orgToken ?? session.accessToken;
  const registers = await apiGet<Array<{ id: string; name: string; occupied?: boolean }> | { items?: Array<{ id: string; name: string }> }>(
    request,
    '/cash-registers',
    token,
  );
  const rows = Array.isArray(registers) ? registers : (registers.items ?? []);
  let registerId = rows[0]?.id;
  if (!registerId) {
    const created = await apiSend<{ id: string }>(request, 'POST', '/cash-registers', token, {
      name: 'Caja E2E',
      code: `E2E${Date.now().toString().slice(-6)}`,
    });
    registerId = created.id;
  }

  const active = await apiGet<{ id?: string } | null>(request, '/cash-registers/my-active-session', token);
  if (!active?.id) {
    await apiSend(request, 'POST', `/cash-registers/${registerId}/open`, token, {
      initialCash: 0,
      initialCashUsd: 0,
    });
  }

  await gotoPath(page, '/pos');
  await expect(page.locator('#pos-product-search-input')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Seleccionar Caja' })).toHaveCount(0);
  return token;
}

async function addProductToCart(page: import('@playwright/test').Page, name: string) {
  await page.locator('#pos-product-search-input').fill(name);
  await page.getByTestId('product-result').filter({ hasText: name }).first().click();
  const viewCart = page.getByRole('button', { name: /ver carrito/i });
  if (await viewCart.isVisible().catch(() => false)) {
    await viewCart.click();
  }
  await expect(page.getByTestId('cart')).toContainText(name);
}

test.describe('POS checkout and Cashea', () => {
  test.use({ storageState: authStatePath('executive') });

  test('cash checkout decrements stock and Cashea creates a receivable', async ({
    page,
    request,
  }) => {
    test.skip(skipIfReadOnly(), 'write flow is disabled in staging read-only mode');
    const token = await ensureRegister(page, request);
    const name = `${runPrefix()}-pos`;
    const created = await apiSend<{ id: string; totalExistence?: number }>(request, 'POST', '/products', token, {
      code: `POS${Date.now().toString().slice(-10)}`,
      name,
      price: 1000,
      dollarPrice: 15,
      baseCost: 8,
      initialStock: 5,
    });

    try {
      await expect
        .poll(async () => {
          await page.locator('#pos-product-search-input').fill(name);
          return page.getByTestId('product-result').filter({ hasText: name }).count();
        }, { timeout: 30_000 })
        .toBeGreaterThan(0);

      const before = await apiGet<{ totalExistence?: number }>(request, `/products/${created.id}`, token);
      const stockBefore = before.totalExistence ?? 5;

      await addProductToCart(page, name);
      await expect(page.getByTestId('cart')).toContainText(/total a cobrar/i);
      await page.getByTestId('cart').getByRole('button', { name: /cobrar/i }).click();
      await expect(page.getByRole('heading', { name: 'Venta completada' })).toBeVisible({ timeout: 20_000 });
      await page.getByRole('button', { name: 'Cerrar' }).click();
      await page.reload();
      await expect(page.locator('#pos-product-search-input')).toBeVisible();

      await expect
        .poll(async () => {
          const sales = await apiGet<Array<{ id: string }> | { items?: Array<{ id: string }> }>(
            request,
            '/sales?limit=20',
            token,
          );
          const rows = Array.isArray(sales) ? sales : (sales.items ?? []);
          return rows.length;
        }, { timeout: 30_000 })
        .toBeGreaterThan(0);

      await expect
        .poll(async () => {
          const after = await apiGet<{ totalExistence?: number }>(request, `/products/${created.id}`, token);
          return after.totalExistence ?? stockBefore;
        }, { timeout: 30_000 })
        .toBe(stockBefore - 1);

      await addProductToCart(page, name);
      await page.getByTestId('pos-more-methods').click();
      await expect(page.getByRole('heading', { name: 'Seleccionar método de pago' })).toBeVisible();
      await page.getByRole('button', { name: 'Agregar método de pago' }).click();
      await page.getByRole('combobox').first().click();
      await page.getByRole('option', { name: 'Cashea' }).click();
      const orderCode = `CASHEA-${Date.now()}`;
      await page.getByLabel('Código de orden Cashea').fill(orderCode);
      await page.getByRole('button', { name: 'Agregar', exact: true }).click();
      await expect(page.getByText(orderCode)).toBeVisible();
      await page.getByRole('button', { name: 'Agregar método de pago' }).click();
      await page.getByRole('button', { name: 'Agregar', exact: true }).click();
      await page.getByRole('button', { name: 'Confirmar pago' }).click();
      await expect(page.getByRole('heading', { name: 'Venta completada' })).toBeVisible({ timeout: 20_000 });
      await page.reload();

      await expect
        .poll(async () => {
          const receivables = await apiGet<Array<{ orderCode?: string }> | { items?: Array<{ orderCode?: string }> }>(
            request,
            `/cashea-receivables?search=${encodeURIComponent(orderCode)}&limit=20`,
            token,
          );
          const rows = Array.isArray(receivables) ? receivables : (receivables.items ?? []);
          return rows.some((row) => row.orderCode === orderCode);
        }, { timeout: 30_000 })
        .toBeTruthy();
    } finally {
      await apiSend(request, 'DELETE', `/products/${created.id}`, token).catch(() => undefined);
    }
  });
});
