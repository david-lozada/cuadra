import type { Page } from '@playwright/test';
import type { DiagnosticSnapshot } from '../fixtures/diagnostics';

export interface RouteAnomaly {
  route: string;
  check: string;
  detail: string;
}

export async function checkBrokenImages(page: Page, route: string): Promise<RouteAnomaly[]> {
  const broken = await page.evaluate(() => {
    return Array.from(document.images)
      .filter((img) => {
        const rect = img.getBoundingClientRect();
        const visible = rect.width > 0 && rect.height > 0 && img.offsetParent !== null;
        return visible && img.complete && img.naturalWidth === 0;
      })
      .map((img) => img.currentSrc || img.src);
  });
  return broken.map((src) => ({
    route,
    check: 'broken-image',
    detail: src,
  }));
}

export async function checkHorizontalOverflow(page: Page, route: string): Promise<RouteAnomaly[]> {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      scrollWidth: doc.scrollWidth,
      innerWidth: window.innerWidth,
    };
  });
  if (overflow.scrollWidth <= overflow.innerWidth + 1) return [];
  return [
    {
      route,
      check: 'horizontal-overflow',
      detail: `scrollWidth ${overflow.scrollWidth} > innerWidth ${overflow.innerWidth}`,
    },
  ];
}

export async function checkDropdownStacking(page: Page, route: string): Promise<RouteAnomaly[]> {
  const anomalies: RouteAnomaly[] = [];
  const triggers = page.locator(
    '[data-slot="select-trigger"], [role="combobox"]:not(#next-logo), [aria-haspopup="menu"]:not([aria-label*="Next.js"])',
  );
  const count = Math.min(await triggers.count(), 4);
  for (let i = 0; i < count; i += 1) {
    const trigger = triggers.nth(i);
    if (!(await trigger.isVisible().catch(() => false))) continue;
    await trigger.click({ timeout: 2000 }).catch(() => undefined);
    const menu = page.locator('[data-slot="select-content"], [role="menu"]').last();
    if (!(await menu.isVisible().catch(() => false))) {
      await page.keyboard.press('Escape').catch(() => undefined);
      continue;
    }
    const result = await menu.evaluate((node) => {
      const rect = node.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + Math.min(rect.height / 2, 12);
      const hit = document.elementFromPoint(cx, cy);
      const insideViewport =
        rect.left >= -1 &&
        rect.top >= -1 &&
        rect.right <= window.innerWidth + 1 &&
        rect.bottom <= window.innerHeight + 1;
      const hitIsDevOverlay = Boolean(hit?.closest('nextjs-portal'));
      const hitsMenu = Boolean(hit && (node === hit || node.contains(hit) || hitIsDevOverlay));
      return {
        insideViewport,
        hitsMenu,
        hitTag: hit ? `${hit.tagName.toLowerCase()}${hit.id ? `#${hit.id}` : ''}` : 'none',
      };
    });
    if (!result.insideViewport || !result.hitsMenu) {
      anomalies.push({
        route,
        check: 'dropdown-stacking',
        detail: `viewport=${result.insideViewport} hit=${result.hitTag}`,
      });
    }
    await page.keyboard.press('Escape').catch(() => undefined);
  }
  return anomalies;
}

export async function checkGateIntegrity(
  page: Page,
  route: string,
  kind: 'role' | 'plan',
): Promise<RouteAnomaly[]> {
  if (kind === 'plan') {
    const upgrade = page.getByText('Este módulo no está en tu plan');
    if (await upgrade.isVisible().catch(() => false)) return [];
    return [
      {
        route,
        check: 'plan-gate',
        detail: 'Plan-gated route rendered protected content',
      },
    ];
  }

  const url = page.url();
  if (/dashboard|login/.test(url)) return [];
  const heading = page.getByRole('heading').first();
  const title = (await heading.textContent().catch(() => '')) ?? '';
  if (/dashboard/i.test(title)) return [];
  return [
    {
      route,
      check: 'role-gate',
      detail: `Forbidden route stayed on ${url} (${title})`,
    },
  ];
}

export function diagnosticsToAnomalies(route: string, snapshot: DiagnosticSnapshot): RouteAnomaly[] {
  const anomalies: RouteAnomaly[] = [];
  for (const err of snapshot.pageErrors) {
    anomalies.push({ route, check: 'pageerror', detail: err });
  }
  for (const err of snapshot.consoleErrors) {
    anomalies.push({ route, check: 'console.error', detail: err });
  }
  for (const err of snapshot.httpErrors) {
    anomalies.push({ route, check: 'http', detail: err });
  }
  return anomalies;
}
