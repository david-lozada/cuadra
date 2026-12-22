import {
  platformNavigationGroups,
  tenantNavigationGroups,
  type NavGroup,
  type NavItem,
} from '@/config/navigation.config';
import { hasMinLevel } from '@/lib/auth/roles';
import { hasPlanLevel } from '@/lib/plan/plan-level';

export type AppShellKind = 'platform' | 'tenant';

interface VisibleNavInput {
  effectiveRoleSlug: string | null | undefined;
  systemRoleSlug: string | null | undefined;
  userFeatures: string[];
  shell: AppShellKind;
  planName?: string | null;
}

export function filterVisibleGroups({
  effectiveRoleSlug,
  systemRoleSlug,
  userFeatures,
  shell,
  planName,
}: VisibleNavInput): NavGroup[] {
  const featureSet = new Set(userFeatures);
  const groups = shell === 'platform' ? platformNavigationGroups : tenantNavigationGroups;
  const roleSlug = shell === 'platform' ? systemRoleSlug : effectiveRoleSlug;
  const masterBypass = systemRoleSlug === 'master';

  const visible: NavGroup[] = [];
  for (const group of groups) {
    const items = group.items.filter((item) => {
      if (!hasMinLevel(roleSlug ?? '', item.minLevel)) return false;
      if (shell === 'tenant' && !masterBypass && item.requiredFeature && !featureSet.has(item.requiredFeature)) {
        return false;
      }
      if (
        shell === 'tenant' &&
        item.requiredPlan &&
        !hasPlanLevel(planName, item.requiredPlan, { systemRoleSlug })
      ) {
        return false;
      }
      return true;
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
