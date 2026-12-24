import { existsSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { authStatePath, E2E_READ_ONLY, type E2ERole } from '../../fixtures/env';
import { credentialsFor } from '../../fixtures/roles';

export function requireRole(role: E2ERole): string {
  const path = authStatePath(role);
  if (!existsSync(path) || !credentialsFor(role)) {
    throw new Error(`Missing storageState for role ${role}`);
  }
  return path;
}

export function skipWithoutRole(role: E2ERole): boolean {
  return !existsSync(authStatePath(role)) || !credentialsFor(role);
}

export async function gotoPath(page: Page, path: string): Promise<void> {
  await page.goto(path);
}

export async function openMobileNavIfNeeded(page: Page): Promise<void> {
  const hamburger = page.getByRole('button', { name: /toggle menu|menú|menu/i });
  if (await hamburger.isVisible().catch(() => false)) {
    await hamburger.click();
  }
}

export function skipIfReadOnly(): boolean {
  return E2E_READ_ONLY;
}

export async function sidebarHasLink(page: Page, label: string): Promise<boolean> {
  await openMobileNavIfNeeded(page);
  const nav = page.getByRole('navigation', { name: /navegación principal/i });
  await nav.waitFor({ state: 'visible', timeout: 15_000 });
  return nav.getByRole('link', { name: new RegExp(`^${label}(?:\\s|$)`) }).isVisible().catch(() => false);
}

export async function waitForDashboard(page: Page): Promise<void> {
  await page.getByRole('heading', { name: 'Dashboard' }).waitFor({ state: 'visible', timeout: 20_000 });
}
