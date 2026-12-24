import { test, expect } from '../../fixtures/diagnostics';
import { apiGet, apiLogin, apiSend } from '../../fixtures/api';
import { authStatePath, E2E_READ_ONLY, runPrefix } from '../../fixtures/env';
import { credentialsFor } from '../../fixtures/roles';
import { gotoPath, skipIfReadOnly } from './helpers';

test.describe('Products, initial stock, and barcodes', () => {
  test.use({ storageState: authStatePath('executive') });

  test('creates a product with initial stock and records Saldo inicial', async ({
    page,
    request,
  }) => {
    test.skip(skipIfReadOnly(), 'write flow is disabled in staging read-only mode');
    const name = `${runPrefix()}-stock`;
    const creds = credentialsFor('executive')!;
    const session = await apiLogin(request, creds.email, creds.password, true);
    const token = session.orgToken ?? session.accessToken;
    let productId: string | undefined;

    try {
      await gotoPath(page, '/products');
      await expect(page.getByTestId('products-table')).toBeVisible();
      await expect(page.getByText(/tasa BCV/i)).not.toContainText('—');
      await page.getByTestId('create-btn').click();
      await page.getByRole('button', { name: 'Generar' }).click();
      await expect(page.locator('input[name="code"]')).not.toHaveValue('');
      await page.locator('input[name="name"]').fill(name);
      await page.locator('input[name="baseCost"]').fill('10');
      await page.getByTestId('product-initial-stock').fill('7');
      await page.getByRole('button', { name: 'Guardar' }).click();
      await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });
      await page.getByPlaceholder('Buscar por nombre, código o marca…').fill(name);
      await expect(page.getByTestId('products-table')).toContainText(name);

      const listed = await apiGet<Array<{ id: string; name: string }> | { items?: Array<{ id: string; name: string }> }>(
        request,
        `/products?search=${encodeURIComponent(name)}&limit=20`,
        token,
      );
      const rows = Array.isArray(listed) ? listed : (listed.items ?? []);
      productId = rows.find((row) => row.name === name)?.id;
      expect(productId).toBeTruthy();

      await gotoPath(page, '/stocks');
      await expect(page.getByTestId('stocks-table')).toBeVisible();
      await expect(page.getByTestId('create-btn')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Nuevo producto' })).toHaveCount(0);
      await page.getByPlaceholder('Buscar por nombre o SKU…').fill(name);
      await expect(page.getByTestId('stocks-table')).toContainText(name);
      await page.getByTestId('stocks-table').getByText(name).locator('visible=true').first().click();
      await page.getByRole('button', { name: 'Historial' }).click();
      await expect(page.getByRole('cell', { name: 'Saldo inicial' }).first()).toBeVisible();

      const kardex = await apiGet<Array<{ document: string }> | { rows?: Array<{ document: string }> }>(
        request,
        `/stocks/kardex?productId=${productId}&page=1&limit=20`,
        token,
      );
      const kardexRows = Array.isArray(kardex) ? kardex : (kardex.rows ?? []);
      expect(kardexRows.some((row) => row.document === 'opening')).toBeTruthy();
    } finally {
      if (productId && !E2E_READ_ONLY) {
        await apiSend(request, 'DELETE', `/products/${productId}`, token).catch(() => undefined);
      }
    }
  });

  test('barcode label dialog renders SVG preview and switches formats', async ({
    page,
    request,
  }) => {
    test.skip(skipIfReadOnly(), 'write flow is disabled in staging read-only mode');
    const name = `${runPrefix()}-barcode`;
    const creds = credentialsFor('executive')!;
    const session = await apiLogin(request, creds.email, creds.password, true);
    const token = session.orgToken ?? session.accessToken;
    const barcode = await apiGet<{ code?: string } | string>(request, '/products/generate-barcode', token);
    const code = typeof barcode === 'string' ? barcode : (barcode.code ?? '');
    expect(code).toMatch(/^\d{13}$/);

    const created = await apiSend<{ id: string }>(request, 'POST', '/products', token, {
      code,
      name,
      price: 1200,
      dollarPrice: 20,
      baseCost: 10,
      initialStock: 2,
    });

    try {
      await gotoPath(page, '/products');
      await page.getByPlaceholder('Buscar por nombre, código o marca…').fill(name);
      await expect(page.getByTestId('products-table')).toContainText(name);
      await page.getByTestId('print-label-btn').locator('visible=true').first().click();
      const dialog = page.getByTestId('barcode-label-dialog');
      await expect(dialog).toBeVisible();
      await expect(page.getByTestId('barcode-label-preview').locator('svg').first()).toBeVisible();

      await dialog.getByRole('combobox', { name: /formato|papel/i }).click();
      await page.getByRole('option', { name: /A4|hoja|3.?x.?8/i }).click();
      await expect(page.getByTestId('barcode-label-preview').locator('svg').first()).toBeVisible();

      await dialog.getByRole('combobox', { name: /formato|papel/i }).click();
      await page.getByRole('option', { name: 'Térmica 50 × 25 mm' }).click();
      await dialog.getByLabel(new RegExp(`copias.*${name}|${name}`, 'i')).fill('3');
      await expect(page.getByTestId('barcode-label-total')).toContainText('3');
      await expect(page.getByTestId('barcode-label-preview').getByTestId('barcode-svg').first()).toBeVisible();
    } finally {
      await apiSend(request, 'DELETE', `/products/${created.id}`, token).catch(() => undefined);
    }
  });
});
