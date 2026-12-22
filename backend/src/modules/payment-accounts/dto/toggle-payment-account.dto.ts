import { IsBoolean } from 'class-validator';

export class TogglePaymentAccountDto {
  @IsBoolean()
  isActive: boolean;
}
