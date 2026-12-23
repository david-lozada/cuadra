import { IsDateString, IsIn, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class CasheaReceivableQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @IsIn(['pending', 'settled', 'credit_note', 'all'])
  status?: 'pending' | 'settled' | 'credit_note' | 'all';

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
