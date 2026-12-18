const ACCESS_TOKEN_KEY = 'accessToken';

/** Org id claim from the active access token, or null when the session has no organization yet. */
export function readAccessTokenOrgId(token?: string | null): string | null {
  const raw =
    token !== undefined
      ? token
      : typeof window === 'undefined'
        ? null
        : localStorage.getItem(ACCESS_TOKEN_KEY);
  if (!raw) return null;

  const payload = raw.split('.')[1];
  if (!payload) return null;

  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      '=',
    );
    const parsed = JSON.parse(atob(padded)) as { orgId?: unknown };
    return typeof parsed.orgId === 'string' && parsed.orgId.length > 0
      ? parsed.orgId
      : null;
  } catch {
    return null;
  }
}

export function accessTokenHasOrgId(token?: string | null): boolean {
  return readAccessTokenOrgId(token) !== null;
}
