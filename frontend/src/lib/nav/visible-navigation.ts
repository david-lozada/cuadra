import { navigationGroups, type NavGroup, type NavItem } from '@/config/navigation.config';
import { hasMinLevel } from '@/lib/auth/roles';
interface VisibleNavInput {
  effectiveRoleSlug: string | null | undefined;
  systemRoleSlug: string | null | undefined;
  userFeatures: string[];
}

export function filterVisibleGroups({
  effectiveRoleSlug,
  systemRoleSlug,
  userFeatures,
}: VisibleNavInput): NavGroup[] {
  const isSystemRole =
    systemRoleSlug === 'master' ||
    systemRoleSlug === 'admin' ||
    systemRoleSlug === 'support';
  const featureSet = new Set(userFeatures);

  const roleForNavItem = (path: string, minLevel: number) =>
    path.startsWith('/admin') || minLevel >= 90 ? systemRoleSlug : effectiveRoleSlug;

  const visible: NavGroup[] = [];
  for (const group of navigationGroups) {
    const items = group.items.filter((item) => {
      const role = roleForNavItem(item.path, item.minLevel);
      if (isSystemRole && item.path.startsWith('/admin')) {
        return hasMinLevel(systemRoleSlug ?? '', item.minLevel);
      }
      if (isSystemRole) return true;
      return (
        hasMinLevel(role ?? '', item.minLevel) &&
        (!item.requiredFeature || featureSet.has(item.requiredFeature))
      );
    });
    if (items.length > 0) {
      visible.push({ ...group, items });
    }
  }
  return visible;
}

export function canAccessNavItem(item: NavItem, input: VisibleNavInput): boolean {
  return filterVisibleGroups(input).some((group) =>
    group.items.some((visible) => visible.key === item.key),
  );
}
