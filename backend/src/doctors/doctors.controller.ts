import { BadRequestException, Body, Controller, Get, Param, ParseIntPipe, Put, Query } from '@nestjs/common';
import { CurrentUser, Public, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../common/roles.js';
import { isValidDate, todayLocal } from '../common/time.js';
import { DoctorsService } from './doctors.service.js';
import { SetHoursDto } from './dto.js';
import { ScheduleService } from './schedule.service.js';

@Controller('doctors')
export class DoctorsController {
  constructor(
    private readonly doctors: DoctorsService,
    private readonly schedule: ScheduleService,
  ) {}

  @Public()
  @Get()
  list() {
    return this.doctors.list();
  }

  @Roles('owner', 'reception')
  @Get('all')
  listAll() {
    return this.doctors.list(true);
  }

  @Public()
  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.doctors.get(id);
  }

  /** Free slots for one day. */
  @Public()
  @Get(':id/slots')
  slots(@Param('id', ParseIntPipe) id: number, @Query('date') date?: string) {
    const d = date || todayLocal();
    if (!isValidDate(d)) throw new BadRequestException('Date must look like 2026-12-31');
    return this.schedule.freeSlots(id, d);
  }

  /** The front desk also sees the slot that is running right now. */
  @Roles('reception', 'owner')
  @Get(':id/desk-slots')
  deskSlots(@Param('id', ParseIntPipe) id: number, @Query('date') date?: string) {
    const d = date || todayLocal();
    if (!isValidDate(d)) throw new BadRequestException('Date must look like 2026-12-31');
    return this.schedule.freeSlots(id, d, undefined, true);
  }

  /** Free-slot count for each of the next N days (default 14). */
  @Public()
  @Get(':id/availability')
  availability(@Param('id', ParseIntPipe) id: number, @Query('from') from?: string, @Query('days') days?: string) {
    const f = from || todayLocal();
    if (!isValidDate(f)) throw new BadRequestException('Date must look like 2026-12-31');
    const n = Math.min(Math.max(Number(days) || 14, 1), 60);
    return this.schedule.availability(id, f, n);
  }

  @Roles('doctor', 'owner', 'reception')
  @Put(':id/hours')
  setHours(@Param('id', ParseIntPipe) id: number, @Body() dto: SetHoursDto, @CurrentUser() user: AuthUser) {
    return this.doctors.setHours(id, dto, user);
  }
}
