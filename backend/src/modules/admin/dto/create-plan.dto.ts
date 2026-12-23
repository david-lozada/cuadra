import {
  IsString,
  IsInt,
  IsOptional,
  IsBoolean,
  ValidateIf,
  Min,
} from 'class-validator';

export class CreatePlanDto {
  @IsString()
  name: string;

  @IsString()
  label: string;

  @IsInt()
  amount: number;

  @IsOptional()
  @IsInt()
  annualAmount?: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsString()
  interval: string;

  @IsOptional()
  @IsString()
  features?: string;

  @IsOptional()
  @IsInt()
  maxUsers?: number;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(1)
  maxCashRegisters?: number | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
