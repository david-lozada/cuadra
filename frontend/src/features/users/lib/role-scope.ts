const ROLE_SCOPE_KEYS: Record<string, string> = {
  master: 'roles.scope.master',
  admin: 'roles.scope.admin',
  support: 'roles.scope.support',
  executive: 'roles.scope.executive',
  manager: 'roles.scope.manager',
  employee: 'roles.scope.employee',
};

export function roleScopeKey(slug: string): string | undefined {
  return ROLE_SCOPE_KEYS[slug];
}

export function roleDescription(
  role: { slug: string; description?: string | null },
  t: (key: string) => string,
): string {
  if (role.description?.trim()) return role.description;
  const key = roleScopeKey(role.slug);
  return key ? t(key) : '—';
}

export function roleDisplayName(
  role: { slug?: string; name?: string } | null | undefined,
  t: (key: string) => string,
): string {
  if (!role) return '—';
  if (role.slug) {
    const key = `shell.role.${role.slug}`;
    const translated = t(key);
    if (translated !== key) return translated;
  }
  return role.name ?? '—';
}
