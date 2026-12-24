import { mkdirSync } from 'node:fs';
import { test as setup, expect, type Page } from '@playwright/test';
import { AUTH_DIR, E2E_READ_ONLY, authStatePath, type E2ERole } from './fixtures/env';
import { apiGet, apiLogin, apiSend } from './fixtures/api';
import { credentialsFor, provisionRoles } from './fixtures/roles';

async function loginAs(page: Page, role: E2ERole, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Correo Electrónico').fill(email);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'INGRESAR' }).click();
  if (role === 'admin') {
    await page.waitForURL(/\/admin/, { timeout: 20_000 });
  } else {
    await page.waitForURL(/\/dashboard/, { timeout: 20_000 });
  }
  await expect(page.locator('body')).toBeVisible();
}

setup('authenticate roles and persist storageState', async ({ browser, request }) => {
  mkdirSync(AUTH_DIR, { recursive: true });
  const roles = await provisionRoles(request);
  if (!E2E_READ_ONLY) {
    await ensureBcvRate(request, roles.executive.email, roles.executive.password, roles.admin.email, roles.admin.password);
  }

  const sessions: Array<{ role: E2ERole; email: string; password: string }> = [
    { role: 'executive', ...roles.executive },
    { role: 'admin', ...roles.admin },
  ];
  if (roles.manager) sessions.push({ role: 'manager', ...roles.manager });
  if (roles.employee) sessions.push({ role: 'employee', ...roles.employee });

  for (const session of sessions) {
    const creds = credentialsFor(session.role) ?? session;
    const context = await browser.newContext();
    const page = await context.newPage();
    await loginAs(page, session.role, creds.email, creds.password);
    await context.storageState({ path: authStatePath(session.role) });
    await context.close();
  }
});

async function ensureBcvRate(
  request: Parameters<typeof apiLogin>[0],
  executiveEmail: string,
  executivePassword: string,
  adminEmail: string,
  adminPassword: string,
) {
  const executive = await apiLogin(request, executiveEmail, executivePassword, true);
  const token = executive.orgToken ?? executive.accessToken;
  const latest = await apiGet<{ id?: string; rateBcvUsd?: number } | null>(
    request,
    '/exchange-rates/latest',
    token,
  );
  if (latest?.id && (latest.rateBcvUsd ?? 0) > 0) return;

  const master = await apiLogin(request, adminEmail, adminPassword, false);
  const plans = await apiGet<Array<{ id: string; name: string }>>(request, '/admin/plans?limit=100', master.accessToken);
  const orgs = await apiGet<Array<{ id: string; slug: string; planId?: string; plan?: { id: string; name: string } }>>(
    request,
    '/admin/orgs?limit=100',
    master.accessToken,
  );
  const org = (Array.isArray(orgs) ? orgs : []).find((row) => row.slug === 'default') ?? (Array.isArray(orgs) ? orgs[0] : undefined);
  const negocio = (Array.isArray(plans) ? plans : []).find((plan) => plan.name === 'negocio');
  const basico = (Array.isArray(plans) ? plans : []).find((plan) => plan.name === 'basico' || plan.name === 'free');
  if (!org || !negocio || !basico) {
    throw new Error('Unable to ensure BCV rate: missing default org or canonical plans');
  }

  await apiSend(request, 'PATCH', `/admin/orgs/${org.id}`, master.accessToken, { planId: negocio.id });
  const upgraded = await apiLogin(request, executiveEmail, executivePassword, true);
  await apiSend(request, 'POST', '/exchange-rates', upgraded.orgToken ?? upgraded.accessToken, {
    rateBcvUsd: 60.5,
    rateParalelo: 72,
    source: 'e2e',
  });
  await apiSend(request, 'PATCH', `/admin/orgs/${org.id}`, master.accessToken, { planId: basico.id });
}
