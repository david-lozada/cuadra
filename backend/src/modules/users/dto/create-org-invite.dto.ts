import {
  ArrayUnique,
  IsArray,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateOrgInviteDto {
  @IsEmail({}, { message: 'Ingrese un correo electrónico válido' })
  email: string;

  @IsOptional()
  @IsUUID('4', { message: 'El rol es obligatorio' })
  roleId?: string;

  @IsOptional()
  @IsString()
  @IsIn(['executive', 'manager', 'employee'])
  roleSlug?: string;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  companyIds?: string[];
}
