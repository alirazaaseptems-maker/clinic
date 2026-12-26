import { CleanPhone } from '../common/phone.js';
import { IsInt, IsOptional, IsString, Length, Matches, Min } from 'class-validator';
import { PHONE_PATTERN } from '../auth/dto.js';

export class JoinWaitlistDto {
  @IsInt()
  @Min(1)
  doctorId: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must look like 2026-12-31' })
  date: string;

  @IsOptional()
  @IsString()
  @Length(0, 255)
  note?: string;

  @IsOptional()
  @IsInt()
  familyMemberId?: number;
}

export class DeskJoinWaitlistDto extends JoinWaitlistDto {
  @IsOptional()
  @IsInt()
  patientId?: number;

  @IsOptional()
  @CleanPhone()
  @Matches(PHONE_PATTERN, { message: 'Enter a valid phone number, e.g. 03001234567' })
  phone?: string;

  @IsOptional()
  @IsString()
  @Length(2, 120)
  name?: string;
}

export class OfferDto {
  @Matches(/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/, { message: 'startAt must look like 2026-12-31 10:20' })
  startAt: string;
}
