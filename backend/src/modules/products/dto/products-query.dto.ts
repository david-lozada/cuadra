import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

function toQueryBoolean(value: unknown): unknown {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return value;
}

export class ProductsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Transform(({ value }) => toQueryBoolean(value))
  @IsBoolean()
  includeStock?: boolean;

  @IsOptional()
  @Transform(({ value }) => toQueryBoolean(value))
  @IsBoolean()
  includeUnavailable?: boolean;
}
