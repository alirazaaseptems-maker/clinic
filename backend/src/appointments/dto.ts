import { CleanPhone } from '../common/phone.js';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min, ValidateIf } from 'class-validator';
import { GENDERS, PAY_METHODS, type Gender, type PayMethod } from '../common/roles.js';
import { PHONE_PATTERN } from '../auth/dto.js';

const DATETIME = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/;

export class BookDto {
  @IsInt()
  @Min(1)
  doctorId: number;

  @Matches(DATETIME, { message: 'startAt must look like 2026-12-31 10:20' })
  startAt: string;

  @IsOptional()
  @IsString()
  @Length(0, 255)
  reason?: string;

  /** Leave out when the visit is for the account holder. */
  @IsOptional()
  @IsInt()
  familyMemberId?: number;
}

/** Front desk booking for a walk-in or a phone call. */
export class DeskBookDto extends BookDto {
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

  @IsIn(['walk_in', 'phone'])
  source: 'walk_in' | 'phone';

  /** The patient is standing at the desk: check them in straight away (today only). */
  @IsOptional()
  @IsBoolean()
  checkIn?: boolean;

  /** No normal slot left: add them after the last visit today. startAt is ignored. */
  @IsOptional()
  @IsBoolean()
  extra?: boolean;
}

export class PaymentDto {
  /** null clears a payment recorded by mistake. */
  @ValidateIf((o: PaymentDto) => o.amount !== null)
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  amount: number | null;

  @IsOptional()
  @IsIn(PAY_METHODS)
  method?: PayMethod;
}

export class NoteDto {
  @IsOptional()
  @IsString()
  @Length(0, 5000)
  findings?: string;

  @IsOptional()
  @IsString()
  @Length(0, 5000)
  advice?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Follow-up date must look like 2026-12-31' })
  followUpDate?: string | null;

  @IsOptional()
  @IsBoolean()
  finish?: boolean;
}

export class PersonDto {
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
}

/** Front desk edits. A new phone number also becomes the patient's sign-in. */
export class PatientDto extends PersonDto {
  @IsOptional()
  @CleanPhone()
  @Matches(PHONE_PATTERN, { message: 'Enter a valid phone number, e.g. 03001234567' })
  phone?: string;
}

/** The front desk registers someone who has no visit yet. */
export class NewPatientDto extends PersonDto {
  @IsString()
  @Length(2, 120)
  declare name: string;

  @CleanPhone()
  @Matches(PHONE_PATTERN, { message: 'Enter a valid phone number, e.g. 03001234567' })
  phone: string;
}

export class FamilyMemberDto extends PersonDto {
  @IsString()
  @Length(2, 120)
  declare name: string;

  @IsString()
  @Length(2, 30)
  relation: string;
}

export class TimeOffDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must look like 2026-12-31' })
  fromDate: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must look like 2026-12-31' })
  toDate: string;

  @IsOptional()
  @IsString()
  @Length(0, 120)
  reason?: string;

  /** Only list the bookings that would be affected; change nothing. */
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;

  /** Cancel those bookings and tell the patients. */
  @IsOptional()
  @IsBoolean()
  cancelBookings?: boolean;
}

export class DelayDto {
  @IsInt()
  @Min(0)
  @Max(240)
  minutes: number;
}

export class RescheduleDto {
  @Matches(DATETIME, { message: 'startAt must look like 2026-12-31 10:20' })
  startAt: string;
}

export class StatusDto {
  @IsIn(['booked', 'checked_in', 'with_doctor', 'completed', 'no_show'])
  status: 'booked' | 'checked_in' | 'with_doctor' | 'completed' | 'no_show';
}
