import { SetMetadata } from '@nestjs/common';
import { PLAN_ORDER } from '../plans/plan-catalog';

export const PLAN_LEVEL_KEY = 'planLevel';

export { PLAN_ORDER };

export const PlanLevel = (level: string) => SetMetadata(PLAN_LEVEL_KEY, level);
