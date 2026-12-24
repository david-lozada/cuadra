import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test, expect } from '../fixtures/diagnostics';
import { attachDiagnostics } from '../fixtures/diagnostics';
import { authStatePath, E2E_READ_ONLY, type E2ERole } from '../fixtures/env';
import { availableRoles } from '../fixtures/roles';
import {
  checkBrokenImages,
  checkDropdownStacking,
  checkGateIntegrity,
  checkHorizontalOverflow,
  diagnosticsToAnomalies,
  type RouteAnomaly,
} from './checks';
import { routesForRole } from './routes';

const DESTRUCTIVE = /eliminar|delete|cerrar caja|pagar|guardar|cobrar|anular|borrar/i;
const SAFE_CONTROLS = /tab|historial|general|precios|mensual|anual|filtros|abrir/i;

interface RouteReport {
  role: E2ERole;
  route: string;
  viewport: string;
  status: 'ok' | 'anomaly';
  anomalies: RouteAnomaly[];
}

function seededRandom(seed: number) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

async function openSafeControls(page: import('@playwright/test').Page) {
  const tabs = page.getByRole('button').filter({ hasText: SAFE_CONTROLS });
  const tabCount = Math.min(await tabs.count(), 3);
  for (let i = 0; i < tabCount; i += 1) {
    const tab = tabs.nth(i);
    const label = ((await tab.textContent()) ?? '').trim();
    if (E2E_READ_ONLY && DESTRUCTIVE.test(label)) continue;
    if (await tab.isVisible().catch(() => false)) {
      await tab.click({ timeout: 1500 }).catch(() => undefined);
    }
  }
}

async function monkeyPass(page: import('@playwright/test').Page, seed: number) {
  const rand = seededRandom(seed);
  const buttons = page.getByRole('button');
  const count = await buttons.count();
  const clicks = Math.min(3, count);
  for (let i = 0; i < clicks; i += 1) {
    const index = Math.floor(rand() * count);
    const button = buttons.nth(index);
    const label = `${(await button.textContent().catch(() => ''))} ${(await button.getAttribute('aria-label')) ?? ''}`;
    if (DESTRUCTIVE.test(label)) continue;
    if (!(await button.isVisible().catch(() => false))) continue;
    await button.click({ timeout: 1500 }).catch(() => undefined);
    await page.keyboard.press('Escape').catch(() => undefined);
  }
}

async function auditRoute(
  page: import('@playwright/test').Page,
  route: string,
  diagnostics: ReturnType<typeof attachDiagnostics>,
): Promise<RouteAnomaly[]> {
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(350);
  const anomalies: RouteAnomaly[] = [];
  anomalies.push(...(await checkBrokenImages(page, route)));
  anomalies.push(...(await checkHorizontalOverflow(page, route)));
  anomalies.push(...(await checkDropdownStacking(page, route)));
  await openSafeControls(page);
  if ((page.viewportSize()?.width ?? 1440) >= 768) {
    await monkeyPass(page, route.length * 97 + 13);
  }
  anomalies.push(...diagnosticsToAnomalies(route, diagnostics.snapshot()));
  return anomalies;
}

test.describe('Deep route auditor and bounded monkey crawler', () => {
  test('audits available role sessions', async ({ browser }, testInfo) => {
    const reports: RouteReport[] = [];
    const roles = availableRoles();

    for (const role of roles) {
      const { allowed, forbidden } = routesForRole(role, 'basico');
      for (const viewport of [
        { name: 'desktop', width: 1440, height: 900 },
        { name: 'mobile', width: 390, height: 844 },
      ]) {
        const context = await browser.newContext({
          storageState: authStatePath(role),
          viewport: { width: viewport.width, height: viewport.height },
        });
        const page = await context.newPage();
        const diagnostics = attachDiagnostics(page, testInfo);

        for (const route of allowed) {
          diagnostics.reset();
          let anomalies = await auditRoute(page, route.path, diagnostics);
          if (anomalies.some((item) => item.detail.includes('429'))) {
            await page.waitForTimeout(20_000);
            diagnostics.reset();
            anomalies = await auditRoute(page, route.path, diagnostics);
          }
          reports.push({
            role,
            route: route.path,
            viewport: viewport.name,
            status: anomalies.length ? 'anomaly' : 'ok',
            anomalies,
          });
        }

        if (viewport.name === 'desktop') {
          for (const route of forbidden) {
            diagnostics.reset();
            await page.goto(route.path, { waitUntil: 'domcontentloaded' });
            await page.waitForTimeout(500);
            const kind = (role === 'employee' && route.minLevel > 40) || (role === 'manager' && route.minLevel > 60)
              ? 'role'
              : 'plan';
            const anomalies = await checkGateIntegrity(page, route.path, kind);
            reports.push({
              role,
              route: route.path,
              viewport: viewport.name,
              status: anomalies.length ? 'anomaly' : 'ok',
              anomalies,
            });
          }
        }

        await context.close();
      }
    }

    const outDir = path.join(testInfo.outputDir);
    mkdirSync(outDir, { recursive: true });
    const jsonPath = path.join(outDir, 'crawler-summary.json');
    const mdPath = path.join(outDir, 'crawler-summary.md');
    writeFileSync(jsonPath, JSON.stringify({ generatedAt: new Date().toISOString(), reports }, null, 2));
    const failed = reports.filter((report) => report.status === 'anomaly');
    const markdown = [
      '# Route auditor summary',
      '',
      `- Routes checked: ${reports.length}`,
      `- Anomalies: ${failed.length}`,
      '',
      ...reports.map((report) => {
        const mark = report.status === 'ok' ? 'OK' : 'ANOMALY';
        const details = report.anomalies.map((item) => `  - ${item.check}: ${item.detail}`).join('\n');
        return `- [${mark}] ${report.role} ${report.viewport} ${report.route}${details ? `\n${details}` : ''}`;
      }),
    ].join('\n');
    writeFileSync(mdPath, markdown);
    await testInfo.attach('crawler-summary.json', { path: jsonPath, contentType: 'application/json' });
    await testInfo.attach('crawler-summary.md', { path: mdPath, contentType: 'text/markdown' });

    expect(failed, markdown).toEqual([]);
  });
});
