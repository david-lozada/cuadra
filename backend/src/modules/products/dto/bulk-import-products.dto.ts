import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export const BULK_IMPORT_MAX_ROWS = 500;

export class BulkImportProductRowDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  row?: number;

  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  costUsd?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  dollarPrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  margin?: number;

  @IsOptional()
  @IsString()
  categoryName?: string;

  @IsOptional()
  @IsString()
  brandName?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  minStock?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  initialStock?: number;

  @IsOptional()
  @IsBoolean()
  available?: boolean;
}

export class BulkImportProductsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(BULK_IMPORT_MAX_ROWS)
  @ValidateNested({ each: true })
  @Type(() => BulkImportProductRowDto)
  rows: BulkImportProductRowDto[];

  @IsOptional()
  @IsIn(['skip', 'update'])
  duplicateMode?: 'skip' | 'update';

  @IsOptional()
  @IsBoolean()
  createMissingCatalog?: boolean;
}

export interface BulkImportRowError {
  row: number;
  code?: string;
  message: string;
}

export interface BulkImportResult {
  created: number;
  updated: number;
  skipped: number;
  errors: BulkImportRowError[];
}
