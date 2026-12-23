import { IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class AdjustStockDto {
  @IsUUID() productId: string;
  @IsOptional() @IsInt() delta?: number;
  @IsOptional() @IsInt() @Min(0) newQuantity?: number;
  @IsOptional() @IsString() observation?: string;
}
