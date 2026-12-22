import type { OrganizationInfo, User } from '@/features/auth/models/auth.model';
import { isPlatformRole } from '@/lib/auth/roles';

export function isPlatformUser(user: User | null | undefined): boolean {
  return user?.kind === 'platform' || isPlatformRole(user?.role?.slug);
}

export function platformHomePath(user: User | null | undefined): string {
  return user?.role?.slug === 'support' ? '/admin' : '/admin/organizations';
}

export function postLoginPath(
  user: User | null | undefined,
  organizations: OrganizationInfo[] | undefined,
): string {
  if (isPlatformUser(user)) {
    return platformHomePath(user);
  }
  if (organizations && organizations.length > 1) {
    return '/org-picker';
  }
  return '/dashboard';
}

export function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}
