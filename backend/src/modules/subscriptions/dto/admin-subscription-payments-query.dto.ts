import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const PAYMENT_STATUSES = ['pending', 'approved', 'rejected'] as const;
const PLAN_SLUGS = [
  'basico',
  'negocio',
  'profesional',
  'empresarial',
  'free',
  'Free',
  'starter',
  'professional',
  'enterprise',
] as const;

function emptyToUndefined(value: unknown): unknown {
  if (value === '' || value === null) return undefined;
  return value;
}

function normalizeStatus(value: unknown): unknown {
  const cleaned = emptyToUndefined(value);
  if (typeof cleaned !== 'string') return cleaned;
  const lowered = cleaned.trim().toLowerCase();
  if (lowered === 'all') return undefined;
  return lowered;
}

export class AdminSubscriptionPaymentsQueryDto {
  @IsOptional()
  @Transform(({ value }) => normalizeStatus(value))
  @IsIn([...PAYMENT_STATUSES])
  status?: (typeof PAYMENT_STATUSES)[number];

  @IsOptional()
  @Transform(({ value }) => emptyToUndefined(value))
  @IsUUID()
  planId?: string;

  @IsOptional()
  @Transform(({ value }) => emptyToUndefined(value))
  @IsString()
  @IsIn([...PLAN_SLUGS])
  planSlug?: (typeof PLAN_SLUGS)[number];

  @IsOptional()
  @Transform(({ value }) => emptyToUndefined(value))
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateFrom?: string;

  @IsOptional()
  @Transform(({ value }) => emptyToUndefined(value))
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateTo?: string;

  @IsOptional()
  @Transform(({ value }) => emptyToUndefined(value))
  @IsString()
  @MaxLength(80)
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
