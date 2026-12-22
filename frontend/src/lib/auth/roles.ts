export const ROLE_LEVEL: Record<string, number> = {
  master: 100,
  admin: 90,
  support: 70,
  executive: 80,
  manager: 60,
  employee: 40,
};

export function isPlatformRole(slug: string | null | undefined): boolean {
  return slug === 'master' || slug === 'admin' || slug === 'support';
}

export function hasMinLevel(userRole: string, minLevel: number): boolean {
  return (ROLE_LEVEL[userRole] ?? 0) >= minLevel;
}

/** Pick the slug with the higher privilege level (UI gating). */
export function higherRoleSlug(
  a: string | null | undefined,
  b: string | null | undefined,
): string {
  const left = a || 'employee';
  const right = b || 'employee';
  return (ROLE_LEVEL[left] ?? 0) >= (ROLE_LEVEL[right] ?? 0) ? left : right;
}

export function canAssignRole(actorSlug: string, targetSlug: string): boolean {
  if (isPlatformRole(targetSlug) && !isPlatformRole(actorSlug)) return false;
  if (targetSlug === 'admin' && actorSlug !== 'master') return false;
  if (targetSlug === 'master' && actorSlug !== 'master') return false;
  const actorLevel = ROLE_LEVEL[actorSlug];
  const targetLevel = ROLE_LEVEL[targetSlug];
  if (actorLevel === undefined || targetLevel === undefined) {
    return false;
  }
  if (actorSlug === 'master') {
    return true;
  }
  // Peer executives (co-founders / boards) may assign executive in their org.
  if (
    actorSlug === 'executive' &&
    (targetSlug === 'executive' ||
      targetSlug === 'manager' ||
      targetSlug === 'employee')
  ) {
    return true;
  }
  return targetLevel < actorLevel;
}

/** Org member row actions: actor may edit/reset/remove this membership role. */
export function canManageOrgMember(
  actorSlug: string | null | undefined,
  targetSlug: string | null | undefined,
): boolean {
  if (!actorSlug || !targetSlug) return false;
  return canAssignRole(actorSlug, targetSlug);
}

export function assignableRoleSlugs(actorSlug: string): string[] {
  return Object.keys(ROLE_LEVEL).filter((slug) =>
    canAssignRole(actorSlug, slug),
  );
}

export function isMasterRole(slug: string | null | undefined): boolean {
  return slug === 'master';
}

/** Platform admin UI: actor may edit/deactivate this system user. */
export function canManageAdminUser(
  actorSlug: string | null | undefined,
  targetSlug: string | null | undefined,
): boolean {
  if (!actorSlug) return false;
  if (isMasterRole(actorSlug)) return true;
  if (!targetSlug) return actorSlug === 'admin';
  return canAssignRole(actorSlug, targetSlug);
}
