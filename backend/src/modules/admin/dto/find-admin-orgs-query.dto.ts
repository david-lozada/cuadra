import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { LIFECYCLE_STATUSES, type LifecycleStatus } from '../lifecycle-status';

export class FindAdminOrgsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(LIFECYCLE_STATUSES)
  status?: LifecycleStatus;
}
