import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class SettleCasheaReceivableDto {
  @IsNumber()
  @Min(0)
  settledNetAmount: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  commissionAmount?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
