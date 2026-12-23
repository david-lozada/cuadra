import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class UpdateFiscalProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  fiscalName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  taxId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  fiscalAddress?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== '')
  @IsEmail()
  @MaxLength(200)
  billingEmail?: string | null;
}
