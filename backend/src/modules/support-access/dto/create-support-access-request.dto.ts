import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  SUPPORT_ACCESS_MAX_DURATION_MINUTES,
  SUPPORT_ACCESS_MIN_DURATION_MINUTES,
} from '../support-access.constants';

export class CreateSupportAccessRequestDto {
  @IsUUID()
  targetUserId: string;

  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason: string;

  @Type(() => Number)
  @IsInt()
  @Min(SUPPORT_ACCESS_MIN_DURATION_MINUTES)
  @Max(SUPPORT_ACCESS_MAX_DURATION_MINUTES)
  durationMinutes: number;

  @IsOptional()
  @IsUUID()
  organizationId?: string;
}
