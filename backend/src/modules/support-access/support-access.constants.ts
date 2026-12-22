export const SUPPORT_ACCESS_DURATION_MS: Record<string, number> = {
  '1h': 60 * 60 * 1000,
  '4h': 4 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
};

export const IMPERSONATION_MAX_MS = 60 * 60 * 1000;

export const PLATFORM_ROLES = new Set(['master', 'admin']);
