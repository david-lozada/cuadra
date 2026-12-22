import { ForbiddenException } from '@nestjs/common';

export const PLATFORM_ROLE_SLUGS = ['master', 'admin', 'support'] as const;
export type PlatformRoleSlug = (typeof PLATFORM_ROLE_SLUGS)[number];

export const TENANT_SYSTEM_ROLE_SLUG = 'employee';

export function isPlatformRoleSlug(
  slug: string | undefined | null,
): slug is PlatformRoleSlug {
  return slug === 'master' || slug === 'admin' || slug === 'support';
}

export function isPlatformKind(kind: string | undefined | null): boolean {
  return kind === 'platform';
}

export function assertTenantOrgRole(role: {
  type: string;
  slug: string;
}): void {
  if (role.type === 'system' || isPlatformRoleSlug(role.slug)) {
    throw new ForbiddenException('USER.PLATFORM_ROLE_FORBIDDEN');
  }
}

export function assertPlatformStaffRole(role: {
  type: string;
  slug: string;
}): void {
  if (role.type !== 'system' || !isPlatformRoleSlug(role.slug)) {
    throw new ForbiddenException('ADMIN.STAFF_ROLE_REQUIRED');
  }
}

export function assertNotPlatformUser(user: {
  kind?: string | null;
  role?: { slug?: string | null } | null;
}): void {
  if (isPlatformKind(user.kind) || isPlatformRoleSlug(user.role?.slug)) {
    throw new ForbiddenException('ADMIN.PLATFORM_USER_ORG_FORBIDDEN');
  }
}
