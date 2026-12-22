import {
  IsString,
  IsOptional,
  IsUUID,
  IsIn,
  IsObject,
  IsDateString,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class PushMutationDto {
  @IsString()
  @IsIn(['create', 'update', 'delete'])
  operation: 'create' | 'update' | 'delete';

  @IsString()
  table: string;

  @IsOptional()
  @IsUUID()
  recordId?: string;

  @IsOptional()
  @IsUUID()
  clientMutationId?: string;

  @IsObject()
  data: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  stockSnapshot?: Record<string, number>;

  @IsDateString()
  localTimestamp: string;
}

export class PushRequestDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PushMutationDto)
  mutations: PushMutationDto[];
}
