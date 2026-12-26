import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../common/roles.js';
import { isValidDate, todayLocal } from '../common/time.js';
import { ReportsService, type StatsRange } from './reports.service.js';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Roles('owner', 'reception')
  @Get('daily')
  daily(@Query('date') date?: string) {
    const d = date || todayLocal();
    if (!isValidDate(d)) throw new BadRequestException('Date must look like 2026-12-31');
    return this.reports.daily(d);
  }

  /** A doctor's own numbers. The owner can look at any doctor. No medical details, only counts. */
  @Roles('doctor', 'owner')
  @Get('doctor')
  async doctor(@CurrentUser() user: AuthUser, @Query('range') range: string = '7d', @Query('doctorId') doctorId?: string) {
    if (!['7d', '30d', '12m'].includes(range)) throw new BadRequestException('Range must be 7d, 30d or 12m');
    const id = user.role === 'doctor' ? await this.reports.doctorIdForUser(user.id) : Number(doctorId);
    if (!id) throw new BadRequestException('Choose a doctor');
    return this.reports.doctorStats(id, range as StatsRange);
  }

  @Roles('owner')
  @Get('range')
  range(@Query('to') to?: string, @Query('days') days?: string) {
    const d = to || todayLocal();
    if (!isValidDate(d)) throw new BadRequestException('Date must look like 2026-12-31');
    return this.reports.range(d, Math.min(Math.max(Math.trunc(Number(days)) || 7, 1), 31));
  }

  @Roles('owner')
  @Get('morning')
  morning(@Query('date') date?: string) {
    const d = date || todayLocal();
    if (!isValidDate(d)) throw new BadRequestException('Date must look like 2026-12-31');
    return this.reports.morningMessage(d);
  }
}
