import { IsString, MaxLength, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @IsString()
  token: string;

  @IsString({ message: 'La contraseña debe ser texto' })
  @MinLength(5, { message: 'La contraseña debe tener al menos 5 caracteres' })
  @MaxLength(25, { message: 'La contraseña debe tener máximo 25 caracteres' })
  newPassword: string;
}
