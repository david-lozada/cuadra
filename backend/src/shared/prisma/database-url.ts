const DEFAULT_CONNECTION_LIMIT = '5';

function isPooledHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host.includes('-pooler.') || host.startsWith('pooler.');
}

/**
 * Build the Prisma Client datasource URL without dropping existing query
 * parameters (sslmode, channel_binding, pgbouncer, etc.).
 *
 * Neon pooled hosts get `pgbouncer=true` when the flag is absent so Prisma
 * disables named prepared statements against PgBouncer.
 */
export function buildPrismaDatasourceUrl(
  databaseUrl: string | undefined,
  connectionLimit: string | undefined = process.env.DATABASE_CONNECTION_LIMIT,
): string {
  const raw = databaseUrl?.trim() ?? '';
  if (!raw) return raw;

  const limit = connectionLimit?.trim() || DEFAULT_CONNECTION_LIMIT;

  try {
    const parsed = new URL(raw);

    if (
      connectionLimit?.trim() ||
      !parsed.searchParams.has('connection_limit')
    ) {
      parsed.searchParams.set('connection_limit', limit);
    }

    if (
      isPooledHost(parsed.hostname) &&
      !parsed.searchParams.has('pgbouncer')
    ) {
      parsed.searchParams.set('pgbouncer', 'true');
    }

    return parsed.toString();
  } catch {
    if (/(?:^|[?&])connection_limit=/.test(raw)) return raw;
    const sep = raw.includes('?') ? '&' : '?';
    return `${raw}${sep}connection_limit=${encodeURIComponent(limit)}`;
  }
}
