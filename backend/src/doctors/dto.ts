import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, Matches, Max, Min, ValidateNested } from 'class-validator';

export class SessionDto {
  @IsInt()
  @Min(0)
  @Max(6)
  weekday: number;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Start time must look like 09:00' })
  startTime: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'End time must look like 13:00' })
  endTime: string;
}

export class SetHoursDto {
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(240)
  slotMinutes?: number;

  @IsArray()
  @ArrayMaxSize(28)
  @ValidateNested({ each: true })
  @Type(() => SessionDto)
  hours: SessionDto[];
}
