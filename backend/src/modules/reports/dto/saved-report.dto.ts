import {
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateSavedReportDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @IsObject()
  config: Record<string, unknown>;
}

export class UpdateSavedReportDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;
}
