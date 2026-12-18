import { Global, Module } from '@nestjs/common';
import { CacheService } from './cache.service';
import { OrgPlanCache } from './org-plan-cache.service';

@Global()
@Module({
  providers: [CacheService, OrgPlanCache],
  exports: [CacheService, OrgPlanCache],
})
export class CacheModule {}
