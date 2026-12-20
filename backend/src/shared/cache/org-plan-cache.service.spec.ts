import { Test } from '@nestjs/testing';
import { CacheModule } from './cache.module';
import { CacheService } from './cache.service';
import { OrgPlanCache, orgPlanCacheKey } from './org-plan-cache.service';

describe('OrgPlanCache', () => {
  let cache: CacheService;
  let orgPlanCache: OrgPlanCache;

  beforeEach(() => {
    delete process.env.REDIS_URL;
    cache = new CacheService();
    cache.onModuleInit();
    orgPlanCache = new OrgPlanCache(cache);
  });

  afterEach(async () => {
    await cache.onModuleDestroy();
  });

  test('stores a snapshot under plan:${orgId} until it is invalidated', async () => {
    const orgId = 'org-1';
    const snapshot = { planName: 'free', features: [] as string[] };

    await orgPlanCache.set(orgId, snapshot);

    await expect(cache.get(orgPlanCacheKey(orgId))).resolves.toEqual(snapshot);
    await expect(orgPlanCache.get(orgId)).resolves.toEqual(snapshot);

    await orgPlanCache.invalidate(orgId);

    await expect(orgPlanCache.get(orgId)).resolves.toBeNull();
  });

  test('invalidateMany drops each organization once', async () => {
    await orgPlanCache.set('org-a', { planName: 'starter' });
    await orgPlanCache.set('org-b', { planName: 'starter' });
    await orgPlanCache.set('org-c', { planName: 'enterprise' });

    await orgPlanCache.invalidateMany(['org-a', 'org-b', 'org-a']);

    await expect(orgPlanCache.get('org-a')).resolves.toBeNull();
    await expect(orgPlanCache.get('org-b')).resolves.toBeNull();
    await expect(orgPlanCache.get('org-c')).resolves.toEqual({
      planName: 'enterprise',
    });
  });

  test('CacheModule provides OrgPlanCache without importing feature modules', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CacheModule],
    }).compile();

    expect(moduleRef.get(OrgPlanCache)).toBeInstanceOf(OrgPlanCache);
    await moduleRef.close();
  });
});
