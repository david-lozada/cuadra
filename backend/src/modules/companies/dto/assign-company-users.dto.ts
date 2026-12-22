import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsOptional,
  IsUUID,
} from 'class-validator';

export class AssignUserCompaniesDto {
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  companyIds: string[];

  @IsOptional()
  @IsUUID('4')
  defaultCompanyId?: string;
}

export class AssignCompanyUserDto {
  @IsUUID('4')
  userId: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
