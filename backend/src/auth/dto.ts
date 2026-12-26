import { CleanPhone } from '../common/phone.js';
import { GENDERS, LANGS, type Gender, type Lang } from '../common/roles.js';
import { IsEmail, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';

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
  @Length(6, 72, { message: 'Use a password of 6 to 72 characters' })
  password: string;

  @IsOptional()
  @IsIn(LANGS)
  lang?: Lang;

  /** Needed when the clinic already has a record for this number. */
  @IsOptional()
  @Matches(/^\d{6}$/, { message: 'The code has 6 digits' })
  code?: string;
}

export class ForgotDto {
  @CleanPhone()
  @Matches(PHONE_PATTERN, { message: 'Enter a valid phone number, e.g. 03001234567' })
  phone: string;
}

export class ResetDto extends ForgotDto {
  @Matches(/^\d{6}$/, { message: 'The code has 6 digits' })
  code: string;

  @IsString()
  @Length(6, 72, { message: 'Use a password of 6 to 72 characters' })
  password: string;
}

export class ChangePasswordDto {
  @IsString()
  current: string;

  @IsString()
  @Length(6, 72, { message: 'Use a password of 6 to 72 characters' })
  next: string;
}

export class ProfileDto {
  @IsOptional()
  @IsString()
  @Length(2, 120)
  name?: string;

  @IsOptional()
  @IsInt()
  @Min(1900)
  @Max(2100)
  birthYear?: number | null;

  @IsOptional()
  @IsIn(GENDERS)
  gender?: Gender | null;

  @IsOptional()
  @IsIn(LANGS)
  lang?: Lang;
}

export class LoginDto {
  @CleanPhone()
  @Matches(PHONE_PATTERN, { message: 'Enter a valid phone number, e.g. 03001234567' })
  phone: string;

  @IsString()
  password: string;
}
