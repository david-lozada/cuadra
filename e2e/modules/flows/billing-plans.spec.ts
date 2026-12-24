import { test, expect } from '../../fixtures/diagnostics';
import { authStatePath } from '../../fixtures/env';
import { gotoPath } from './helpers';

test.describe('Billing plans', () => {
  test.use({ storageState: authStatePath('executive') });

  test('shows exactly three offered plans and opens Pago Móvil', async ({ page }) => {
    await gotoPath(page, '/billing');
    const cards = page.getByTestId('billing-plan');
    await expect(cards).toHaveCount(3, { timeout: 20_000 });
    await expect(cards.filter({ has: page.getByText('Básico', { exact: true }) })).toHaveCount(1);
    await expect(cards.filter({ has: page.getByText('Negocio', { exact: true }) })).toHaveCount(1);
    await expect(cards.filter({ has: page.getByText('Profesional', { exact: true }) })).toHaveCount(1);
    await expect(page.getByText('Empresarial')).toHaveCount(0);

    await expect(cards.first()).toContainText('/mes');
    await page.getByRole('button', { name: /anual/i }).evaluate((el: HTMLElement) => el.click());
    await expect(cards.first()).toContainText('/año');
    await page.getByRole('button', { name: /mensual/i }).evaluate((el: HTMLElement) => el.click());
    await expect(cards.first()).toContainText('/mes');

    await cards
      .filter({ has: page.getByText('Negocio', { exact: true }) })
      .getByRole('button', { name: 'Pago Móvil' })
      .evaluate((el: HTMLElement) => el.click());
    await expect(page.getByText('Pago con Pago Móvil')).toBeVisible();
  });
});
