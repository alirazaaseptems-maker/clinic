import { CleanPhone } from '../common/phone.js';
import { IsIn, IsInt, IsOptional, IsString, Length, Matches, Min } from 'class-validator';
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
}

export class RescheduleDto {
  @Matches(DATETIME, { message: 'startAt must look like 2026-12-31 10:20' })
  startAt: string;
}

export class StatusDto {
  @IsIn(['booked', 'checked_in', 'completed', 'no_show'])
  status: 'booked' | 'checked_in' | 'completed' | 'no_show';
}
