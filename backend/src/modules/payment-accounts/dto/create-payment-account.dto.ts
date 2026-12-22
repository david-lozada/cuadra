import {
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PAYMENT_ACCOUNT_TYPES } from '../payment-account-details';

export class CreatePaymentAccountDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  alias: string;

  @IsString()
  @IsIn([...PAYMENT_ACCOUNT_TYPES])
  type: (typeof PAYMENT_ACCOUNT_TYPES)[number];

  @IsOptional()
  @IsString()
  @IsIn(['VES', 'USD'])
  currency?: 'VES' | 'USD';

  @IsObject()
  details: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
