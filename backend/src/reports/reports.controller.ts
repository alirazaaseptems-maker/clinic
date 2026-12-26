import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { isValidDate, todayLocal } from '../common/time.js';
import { ReportsService } from './reports.service.js';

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

  @Roles('owner')
  @Get('morning')
  morning(@Query('date') date?: string) {
    const d = date || todayLocal();
    if (!isValidDate(d)) throw new BadRequestException('Date must look like 2026-12-31');
    return this.reports.morningMessage(d);
  }
}
