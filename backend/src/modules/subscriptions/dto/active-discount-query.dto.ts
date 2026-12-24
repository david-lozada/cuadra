import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';

export class ActiveDiscountQueryDto {
  @IsUUID()
  planId: string;

  @IsOptional()
  @IsString()
  @IsIn(['monthly', 'annual'])
  billingInterval?: string;
}
