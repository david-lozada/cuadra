import type { OrganizationInfo, User } from '@/features/auth/models/auth.model';
import { isPlatformRole } from '@/lib/auth/roles';

export function isPlatformUser(user: User | null | undefined): boolean {
  return user?.kind === 'platform' || isPlatformRole(user?.role?.slug);
}

export function postLoginPath(
  user: User | null | undefined,
  organizations: OrganizationInfo[] | undefined,
): string {
  if (isPlatformUser(user) && (!organizations || organizations.length === 0)) {
    return user?.role?.slug === 'support' ? '/dashboard' : '/admin/organizations';
  }
  if (organizations && organizations.length > 1) {
    return '/org-picker';
  }
  return '/dashboard';
}
