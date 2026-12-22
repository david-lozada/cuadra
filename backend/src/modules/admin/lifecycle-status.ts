export const LIFECYCLE_STATUSES = [
  'active',
  'inactive',
  'archived',
  'all',
] as const;

export type LifecycleStatus = (typeof LIFECYCLE_STATUSES)[number];

/**
 * Applies archive/active filters.
 * Default (no status, no isActive) keeps the historical active-only list
 * and always hides archived rows unless status is archived or all.
 * `isActive` remains supported for older callers.
 */
export function applyLifecycleStatusFilter(
  where: Record<string, unknown>,
  status?: string,
  isActive?: string,
): void {
  if (status === 'archived') {
    where.archivedAt = { not: null };
    return;
  }
  if (status === 'all') {
    return;
  }
  if (status === 'inactive') {
    where.archivedAt = null;
    where.isActive = false;
    return;
  }
  if (status === 'active') {
    where.archivedAt = null;
    where.isActive = true;
    return;
  }

  where.archivedAt = null;
  if (isActive === 'false') {
    where.isActive = false;
  } else if (isActive !== 'all') {
    where.isActive = true;
  }
}
