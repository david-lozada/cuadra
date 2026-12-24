import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROLE_LEVEL, type E2ERole } from '../fixtures/env';

export interface AuditedRoute {
  key: string;
  path: string;
  minLevel: number;
  requiredPlan?: string;
  shell: 'tenant' | 'platform';
}

const FRONTEND_SRC = path.resolve(__dirname, '../../frontend/src');

function readFrontend(relativePath: string): string {
  return readFileSync(path.join(FRONTEND_SRC, relativePath), 'utf8');
}

function extractNavRoutes(source: string, shell: 'tenant' | 'platform'): AuditedRoute[] {
  const routes: AuditedRoute[] = [];
  const itemPattern =
    /\{\s*key:\s*'([^']+)'[\s\S]*?path:\s*'([^']+)'[\s\S]*?minLevel:\s*(\d+)([\s\S]*?)\}/g;
  let match: RegExpExecArray | null;
  while ((match = itemPattern.exec(source))) {
    const [, key, routePath, minLevel, rest] = match;
    const planMatch = rest.match(/requiredPlan:\s*'([^']+)'/);
    routes.push({
      key,
      path: routePath,
      minLevel: Number(minLevel),
      requiredPlan: planMatch?.[1],
      shell,
    });
  }
  return routes;
}

function extractPlanGates(source: string): Record<string, string> {
  const gates: Record<string, string> = {};
  const pattern = /\{\s*path:\s*'([^']+)'\s*,\s*requiredPlan:\s*'([^']+)'/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    gates[match[1]] = match[2];
  }
  return gates;
}

export function loadAuditedRoutes(): AuditedRoute[] {
  const navigation = readFrontend('config/navigation.config.ts');
  const planRoutes = readFrontend('lib/plan/plan-routes.ts');
  const tenantBlock = navigation.slice(
    navigation.indexOf('export const tenantNavigationGroups'),
    navigation.indexOf('export const platformNavigationGroups'),
  );
  const platformBlock = navigation.slice(navigation.indexOf('export const platformNavigationGroups'));
  const gates = extractPlanGates(planRoutes);
  const routes = [
    ...extractNavRoutes(tenantBlock, 'tenant'),
    ...extractNavRoutes(platformBlock, 'platform'),
  ];
  for (const route of routes) {
    if (!route.requiredPlan && gates[route.path]) {
      route.requiredPlan = gates[route.path];
    }
  }
  if (routes.length === 0) {
    throw new Error('Route auditor found zero routes in navigation.config.ts');
  }
  return routes;
}

const PLAN_ORDER: Record<string, number> = {
  basico: 0,
  free: 0,
  negocio: 1,
  starter: 1,
  profesional: 2,
  professional: 2,
  empresarial: 3,
  enterprise: 3,
};

export function roleCanAccess(role: E2ERole, route: AuditedRoute): boolean {
  if (route.shell === 'platform') {
    return role === 'admin';
  }
  if (role === 'admin') return false;
  return (ROLE_LEVEL[role] ?? 0) >= route.minLevel;
}

export function planAllows(route: AuditedRoute, planName = 'basico'): boolean {
  if (!route.requiredPlan) return true;
  return (PLAN_ORDER[planName] ?? 0) >= (PLAN_ORDER[route.requiredPlan] ?? 99);
}

export function routesForRole(role: E2ERole, planName = 'basico'): {
  allowed: AuditedRoute[];
  forbidden: AuditedRoute[];
} {
  const all = loadAuditedRoutes();
  const allowed: AuditedRoute[] = [];
  const forbidden: AuditedRoute[] = [];
  for (const route of all) {
    if (roleCanAccess(role, route) && (route.shell === 'platform' || planAllows(route, planName))) {
      allowed.push(route);
    } else if (route.shell === 'tenant' && role !== 'admin') {
      forbidden.push(route);
    }
  }
  return { allowed, forbidden };
}
