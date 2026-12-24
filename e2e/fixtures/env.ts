import path from 'node:path';

export const E2E_BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
export const E2E_API_URL = process.env.E2E_API_URL ?? 'http://localhost:4000/api';
export const E2E_READ_ONLY = process.env.E2E_READ_ONLY === 'true';

export const AUTH_DIR = path.resolve(__dirname, '../.auth');

export type TenantRole = 'executive' | 'manager' | 'employee';
export type PlatformRole = 'admin';
export type E2ERole = TenantRole | PlatformRole;

export const ROLE_LEVEL: Record<string, number> = {
  master: 100,
  admin: 90,
  executive: 80,
  manager: 60,
  employee: 40,
};

export const SEEDED_USERS = {
  admin: {
    email: process.env.E2E_ADMIN_EMAIL ?? process.env.E2E_STAGING_ADMIN_EMAIL ?? 'admin@cuadra.app',
    password:
      process.env.E2E_ADMIN_PASSWORD ?? process.env.E2E_STAGING_ADMIN_PASSWORD ?? '000000',
  },
  executive: {
    email: process.env.E2E_EXECUTIVE_EMAIL ?? process.env.E2E_STAGING_EMAIL ?? 'demo@cuadra.app',
    password:
      process.env.E2E_EXECUTIVE_PASSWORD ?? process.env.E2E_STAGING_PASSWORD ?? '000000',
  },
} as const;

export function authStatePath(role: E2ERole): string {
  return path.join(AUTH_DIR, `${role}.json`);
}

export function runPrefix(): string {
  return `E2E-${Date.now()}`;
}

export function isApiUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const api = new URL(E2E_API_URL);
    return parsed.origin === api.origin && parsed.pathname.startsWith(api.pathname.replace(/\/$/, ''));
  } catch {
    return url.includes('/api/');
  }
}
