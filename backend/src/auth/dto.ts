import { CleanPhone } from '../common/phone.js';
import { IsEmail, IsOptional, IsString, Length, Matches, MinLength } from 'class-validator';

export const PHONE_PATTERN = /^\+?[0-9]{10,15}$/;

export class RegisterDto {
  @IsString()
  @Length(2, 120)
  name: string;

  @CleanPhone()

  @Matches(PHONE_PATTERN, { message: 'Enter a valid phone number, e.g. 03001234567' })
  phone: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  @MinLength(6)
  password: string;
}

export class LoginDto {
  @CleanPhone()
  @Matches(PHONE_PATTERN, { message: 'Enter a valid phone number, e.g. 03001234567' })
  phone: string;

  @IsString()
  password: string;
}
