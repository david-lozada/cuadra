import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class StartImpersonationDto {
  @IsUUID()
  targetUserId: string;

  @IsOptional()
  @IsUUID()
  organizationId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
