import type { User } from '@/features/users/models/user.model';
import type { Role } from '@/features/roles/models/role.model';
import { ROLE_LEVEL } from '@/lib/auth/roles';

export function userInitials(user: Pick<User, 'firstName' | 'lastName'>): string {
  const first = user.firstName?.trim().charAt(0) ?? '';
  const last = user.lastName?.trim().charAt(0) ?? '';
  return `${first}${last}`.toUpperCase() || '?';
}

export function userFullName(user: Pick<User, 'firstName' | 'lastName'>): string {
  return `${user.firstName} ${user.lastName}`.trim();
}

export function roleLevel(role: { slug?: string; level?: number } | null | undefined): number | undefined {
  if (!role) return undefined;
  if (typeof role.level === 'number') return role.level;
  if (role.slug && ROLE_LEVEL[role.slug] != null) return ROLE_LEVEL[role.slug];
  return undefined;
}

export function formatLastAccess(
  value: string | null | undefined,
  locale: string,
  labels: { today: string; yesterday: string },
): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfThatDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startOfToday.getTime() - startOfThatDay.getTime()) / 86_400_000);
  const time = date.toLocaleTimeString(locale === 'en' ? 'en-US' : 'es-VE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  if (diffDays === 0) return `${labels.today}, ${time}`;
  if (diffDays === 1) return `${labels.yesterday}, ${time}`;
  return date.toLocaleDateString(locale === 'en' ? 'en-US' : 'es-VE', {
    day: 'numeric',
    month: 'short',
  });
}

export function countUsersByRole(users: User[]): Record<string, number> {
  return users.reduce<Record<string, number>>((acc, user) => {
    const key = user.role?.id ?? user.idRole;
    if (!key) return acc;
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});
}

export function mergeRolesWithUsers(roles: Role[], users: User[]): Role[] {
  const byId = new Map(roles.map((role) => [role.id, role]));
  for (const user of users) {
    const role = user.role;
    if (!role || byId.has(role.id)) continue;
    byId.set(role.id, {
      id: role.id,
      name: role.name,
      slug: role.slug,
      type: 'org',
      level: roleLevel(role) ?? 0,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  }
  return Array.from(byId.values()).sort((a, b) => b.level - a.level);
}
