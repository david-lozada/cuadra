import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ValidateDiscountDto {
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  code: string;

  @IsUUID()
  planId: string;

  @IsOptional()
  @IsString()
  @IsIn(['monthly', 'annual'])
  billingInterval?: string;
}
