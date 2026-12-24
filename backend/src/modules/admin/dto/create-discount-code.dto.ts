import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateDiscountCodeDto {
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  @Matches(/^[A-Za-z0-9_-]+$/)
  code: string;

  @IsString()
  @IsIn(['PERCENTAGE', 'FIXED_USD'])
  type: 'PERCENTAGE' | 'FIXED_USD';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  value: number;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(['monthly', 'annual'], { each: true })
  applicableIntervals?: Array<'monthly' | 'annual'>;

  @IsOptional()
  @IsString()
  @IsIn(['ONCE', 'REPEATING', 'FOREVER'])
  duration?: 'ONCE' | 'REPEATING' | 'FOREVER';

  @ValidateIf(
    (dto: CreateDiscountCodeDto) =>
      dto.duration === 'REPEATING' || dto.durationCycles != null,
  )
  @Type(() => Number)
  @IsInt()
  @Min(1)
  durationCycles?: number;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxRedemptions?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  maxPerOrg?: number;

  @IsOptional()
  @IsDateString()
  startsAt?: string | null;

  @IsOptional()
  @IsDateString()
  expiresAt?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  planIds?: string[];
}
