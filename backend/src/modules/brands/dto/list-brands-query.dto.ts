import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ListBrandsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['true', 'false', '1', '0'])
  includeUnavailable?: string;
}
