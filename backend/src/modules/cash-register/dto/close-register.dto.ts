import { Type } from 'class-transformer';
import { IsNumber, Min, IsOptional, IsString } from 'class-validator';

export class CloseRegisterDto {
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  countedCash: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  countedCashUsd?: number;

  @IsString()
  @IsOptional()
  notes?: string;
}
