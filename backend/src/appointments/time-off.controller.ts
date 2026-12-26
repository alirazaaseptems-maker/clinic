import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../common/roles.js';
import { addDays, isValidDate, nowLocal, todayLocal } from '../common/time.js';
import { ScheduleService } from '../doctors/schedule.service.js';
import { TimeOff } from '../entities/index.js';
import { WaitlistService } from '../waitlist/waitlist.service.js';
import { AppointmentsService, view } from './appointments.service.js';
import { DelayDto, TimeOffDto } from './dto.js';

/** Days off and "running late": the parts of a schedule that touch booked patients. */
@Roles('doctor', 'reception', 'owner')
@Controller('doctors/:id')
export class TimeOffController {
  constructor(
    @InjectRepository(TimeOff) private readonly timeOff: Repository<TimeOff>,
    private readonly schedule: ScheduleService,
    private readonly appointments: AppointmentsService,
    private readonly waitlist: WaitlistService,
  ) {}

  private async check(id: number, user: AuthUser) {
    const doctor = await this.schedule.getDoctor(id);
    if (user.role === 'doctor' && doctor.userId !== user.id) throw new ForbiddenException('You can only change your own schedule');
    return doctor;
  }

  @Get('time-off')
  async list(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    await this.check(id, user);
    return this.timeOff.find({ where: { doctorId: id, toDate: MoreThanOrEqual(todayLocal()) }, order: { fromDate: 'ASC' } });
  }

  @Post('time-off')
  async add(@Param('id', ParseIntPipe) id: number, @Body() dto: TimeOffDto, @CurrentUser() user: AuthUser) {
    await this.check(id, user);
    if (!isValidDate(dto.fromDate) || !isValidDate(dto.toDate)) throw new BadRequestException('Pick valid dates');
    if (dto.fromDate < todayLocal()) throw new BadRequestException('The first day has already passed');
    if (dto.toDate < dto.fromDate) throw new BadRequestException('The last day must not be before the first');
    if (dto.toDate > addDays(dto.fromDate, 180)) throw new BadRequestException('Days off can cover up to 180 days at a time');
    const affected = (await this.schedule.liveAppointmentsFor([id], nowLocal())).filter(
      (a) => a.status === 'booked' && a.startAt.slice(0, 10) >= dto.fromDate && a.startAt.slice(0, 10) <= dto.toDate,
    );
    if (dto.dryRun) return { timeOff: null, affected: affected.map(view), cancelled: 0 };

    const saved = await this.timeOff.save(this.timeOff.create({ doctorId: id, fromDate: dto.fromDate, toDate: dto.toDate, reason: dto.reason?.trim() || null }));
    await this.waitlist.closeDays(id, dto.fromDate, dto.toDate);
    let cancelled = 0;
    if (dto.cancelBookings) for (const a of affected) if (await this.appointments.cancelForTimeOff(a)) cancelled++;
    return { timeOff: saved, affected: affected.map(view), cancelled };
  }

  @Delete('time-off/:offId')
  async remove(@Param('id', ParseIntPipe) id: number, @Param('offId', ParseIntPipe) offId: number, @CurrentUser() user: AuthUser) {
    await this.check(id, user);
    const res = await this.timeOff.delete({ id: offId, doctorId: id });
    if (!res.affected) throw new NotFoundException('Days off not found');
    return { ok: true };
  }

  @Put('delay')
  async delay(@Param('id', ParseIntPipe) id: number, @Body() dto: DelayDto, @CurrentUser() user: AuthUser) {
    await this.check(id, user);
    return this.appointments.setDelay(id, dto.minutes);
  }
}
