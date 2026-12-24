import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import type { APIRequestContext } from '@playwright/test';
import { AUTH_DIR, E2E_READ_ONLY, SEEDED_USERS, type E2ERole } from './env';
import { apiGet, apiLogin, apiSend, getRolesMap } from './api';

export interface RoleCredentials {
  email: string;
  password: string;
  userId?: string;
  ephemeral?: boolean;
}

export interface ProvisionedRoles {
  admin: RoleCredentials;
  executive: RoleCredentials;
  manager?: RoleCredentials;
  employee?: RoleCredentials;
  createdUserIds: string[];
  restoredPlan?: { id: string; maxUsers: number };
}

const MANIFEST_PATH = `${AUTH_DIR}/roles.json`;

function randomPassword(): string {
  return `E2e${Math.random().toString(36).slice(2, 10)}9`;
}

function envCreds(role: 'manager' | 'employee'): RoleCredentials | undefined {
  const email =
    process.env[`E2E_${role.toUpperCase()}_EMAIL`] ??
    process.env[`E2E_STAGING_${role.toUpperCase()}_EMAIL`];
  const password =
    process.env[`E2E_${role.toUpperCase()}_PASSWORD`] ??
    process.env[`E2E_STAGING_${role.toUpperCase()}_PASSWORD`];
  if (!email || !password) return undefined;
  return { email, password };
}

export function readRoleManifest(): ProvisionedRoles | undefined {
  if (!existsSync(MANIFEST_PATH)) return undefined;
  return JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')) as ProvisionedRoles;
}

export function writeRoleManifest(manifest: ProvisionedRoles): void {
  mkdirSync(AUTH_DIR, { recursive: true });
  writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
}

export async function provisionRoles(request: APIRequestContext): Promise<ProvisionedRoles> {
  const manifest: ProvisionedRoles = {
    admin: { ...SEEDED_USERS.admin },
    executive: { ...SEEDED_USERS.executive },
    createdUserIds: [],
  };

  if (E2E_READ_ONLY) {
    manifest.manager = envCreds('manager');
    manifest.employee = envCreds('employee');
    writeRoleManifest(manifest);
    return manifest;
  }

  const master = await apiLogin(request, manifest.admin.email, manifest.admin.password, false);
  const plans = await apiGet<Array<{ id: string; name: string; maxUsers: number }>>(
    request,
    '/admin/plans?limit=100',
    master.accessToken,
  );
  const planRows = Array.isArray(plans) ? plans : [];
  const basico = planRows.find((plan) => plan.name === 'basico' || plan.name === 'free');
  if (basico && basico.maxUsers < 4) {
    await apiSend(request, 'PATCH', `/admin/plans/${basico.id}`, master.accessToken, {
      maxUsers: 10,
    });
    manifest.restoredPlan = { id: basico.id, maxUsers: basico.maxUsers };
  }

  const executive = await apiLogin(
    request,
    manifest.executive.email,
    manifest.executive.password,
    true,
  );
  const orgToken = executive.orgToken ?? executive.accessToken;
  const roles = await getRolesMap(request, orgToken);
  if (!roles.manager || !roles.employee) {
    throw new Error(`Missing manager/employee roles: ${JSON.stringify(roles)}`);
  }

  const stamp = Date.now();
  for (const role of ['manager', 'employee'] as const) {
    const email = `e2e-${role}-${stamp}@test.com`;
    const password = randomPassword();
    const created = await apiSend<{ id: string }>(request, 'POST', '/users', orgToken, {
      email,
      password,
      userName: `e2e${role}${String(stamp).slice(-6)}`,
      firstName: 'E2E',
      lastName: role === 'manager' ? 'Gerente' : 'Empleado',
      idRole: roles[role],
    });
    manifest[role] = { email, password, userId: created.id, ephemeral: true };
    manifest.createdUserIds.push(created.id);
  }

  writeRoleManifest(manifest);
  return manifest;
}

export async function teardownRoles(request: APIRequestContext): Promise<void> {
  if (E2E_READ_ONLY) return;
  const manifest = readRoleManifest();
  if (!manifest) return;

  const executive = await apiLogin(
    request,
    manifest.executive.email,
    manifest.executive.password,
    true,
  );
  const orgToken = executive.orgToken ?? executive.accessToken;
  for (const userId of manifest.createdUserIds) {
    try {
      await apiSend(request, 'DELETE', `/users/${userId}`, orgToken);
    } catch {
      // Best-effort cleanup against an ephemeral CI database.
    }
  }

  if (manifest.restoredPlan) {
    try {
      const master = await apiLogin(request, manifest.admin.email, manifest.admin.password, false);
      await apiSend(request, 'PATCH', `/admin/plans/${manifest.restoredPlan.id}`, master.accessToken, {
        maxUsers: manifest.restoredPlan.maxUsers,
      });
    } catch {
      // Best-effort restore of the seeded Básico seat limit.
    }
  }
}

export function credentialsFor(role: E2ERole): RoleCredentials | undefined {
  const manifest = readRoleManifest();
  if (!manifest) {
    if (role === 'admin' || role === 'executive') return SEEDED_USERS[role];
    return envCreds(role);
  }
  return manifest[role];
}

export function availableRoles(): E2ERole[] {
  const roles: E2ERole[] = ['executive', 'admin'];
  if (credentialsFor('manager')) roles.push('manager');
  if (credentialsFor('employee')) roles.push('employee');
  return roles;
}
