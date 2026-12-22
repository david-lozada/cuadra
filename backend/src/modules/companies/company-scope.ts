/** Helpers for active-company filters on operational records. */

export function companyScopeWhere(companyId?: string): { companyId?: string } {
  return companyId ? { companyId } : {};
}

export function companyStockWhere(companyId?: string): {
  available: boolean;
  deletedAt: null;
  companyId?: string;
} {
  return {
    available: true,
    deletedAt: null,
    ...(companyId ? { companyId } : {}),
  };
}

export function readBodyCompanyId(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined;
  const value = (body as { companyId?: unknown }).companyId;
  if (typeof value === 'string' && value.trim()) return value.trim();
  return undefined;
}
