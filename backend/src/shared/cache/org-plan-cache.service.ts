import { Injectable } from '@nestjs/common';
import { CacheService } from './cache.service';

/** How long TenantMiddleware may reuse an organization plan snapshot. */
export const ORG_PLAN_CACHE_TTL_SECONDS = 600;

export function orgPlanCacheKey(organizationId: string): string {
  return `plan:${organizationId}`;
}

/**
 * Shared read/write/invalidation for the tenant plan snapshot.
 * Callers that change an org's plan, slug, or active flag must invalidate
 * so plan-gated requests do not wait out the TTL.
 */
@Injectable()
export class OrgPlanCache {
  constructor(private readonly cache: CacheService) {}

  get<T>(organizationId: string): Promise<T | null> {
    return this.cache.get<T>(orgPlanCacheKey(organizationId));
  }

  set(organizationId: string, value: unknown): Promise<void> {
    return this.cache.set(
      orgPlanCacheKey(organizationId),
      value,
      ORG_PLAN_CACHE_TTL_SECONDS,
    );
  }

  invalidate(organizationId: string): Promise<void> {
    return this.cache.del(orgPlanCacheKey(organizationId));
  }

  async invalidateMany(organizationIds: Iterable<string>): Promise<void> {
    const ids = [...new Set(organizationIds)];
    await Promise.all(ids.map((id) => this.invalidate(id)));
  }
}
