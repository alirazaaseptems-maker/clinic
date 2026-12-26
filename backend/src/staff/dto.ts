import { CleanPhone } from '../common/phone.js';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min, MinLength } from 'class-validator';
import { PHONE_PATTERN } from '../auth/dto.js';

export class CreateStaffDto {
  @IsString()
  @Length(2, 120)
  name: string;

  @CleanPhone()

  @Matches(PHONE_PATTERN, { message: 'Enter a valid phone number, e.g. 03001234567' })
  phone: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsIn(['reception', 'doctor', 'owner'])
  role: 'reception' | 'doctor' | 'owner';

  @IsOptional()
  @IsString()
  @Length(2, 120)
  specialty?: string;

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(240)
  slotMinutes?: number;

  @IsOptional()
  @IsString()
  @Length(0, 60)
  room?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  feePkr?: number;
}

export class UpdateDoctorDto {
  @IsOptional()
  @IsString()
  @Length(2, 120)
  specialty?: string;

  @IsOptional()
  @IsString()
  @Length(0, 60)
  room?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  feePkr?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class SetActiveDto {
  @IsBoolean()
  active: boolean;
}
