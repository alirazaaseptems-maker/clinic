import { BadRequestException, Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../common/roles.js';
import { isValidDate, todayLocal } from '../common/time.js';
import { User } from '../entities/index.js';
import { WaitlistService } from '../waitlist/waitlist.service.js';
import { AppointmentsService, view } from './appointments.service.js';
import { BookDto, DeskBookDto, RescheduleDto, StatusDto } from './dto.js';
import { PatientsService } from './patients.service.js';

@Controller('appointments')
export class AppointmentsController {
  constructor(
    private readonly appointments: AppointmentsService,
    private readonly patients: PatientsService,
    private readonly waitlist: WaitlistService,
  ) {}

  /** Patient books for themselves in the app. */
  @Roles('patient')
  @Post()
  async book(@Body() dto: BookDto, @CurrentUser() user: AuthUser) {
    const patient = await this.patients.resolve({ patientId: user.id });
    const appt = await this.appointments.book({
      doctorId: dto.doctorId,
      startAt: dto.startAt,
      patient,
      source: 'app',
      bookedById: user.id,
      reason: dto.reason,
      enforceDailyLimit: true,
    });
    return view(appt);
  }

  /** Front desk adds a walk-in or a phone booking. */
  @Roles('reception', 'owner')
  @Post('desk')
  async deskBook(@Body() dto: DeskBookDto, @CurrentUser() user: AuthUser) {
    const patient: User = await this.patients.resolve(dto);
    const appt = await this.appointments.book({
      doctorId: dto.doctorId,
      startAt: dto.startAt,
      patient,
      source: dto.source,
      bookedById: user.id,
      reason: dto.reason,
    });
    return view(appt);
  }

  @Roles('patient')
  @Get('mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.appointments.mine(user.id);
  }

  /** The day's list. Doctors only see their own. */
  @Roles('reception', 'owner', 'doctor')
  @Get('day')
  async day(@CurrentUser() user: AuthUser, @Query('date') date?: string, @Query('doctorId') doctorId?: string) {
    const d = date || todayLocal();
    if (!isValidDate(d)) throw new BadRequestException('Date must look like 2026-12-31');
    const id = user.role === 'doctor' ? await this.appointments.doctorIdForUser(user.id) : Number(doctorId) || undefined;
    return this.appointments.day(d, id);
  }

  @Get(':id')
  async one(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    const a = await this.appointments.findOne(id);
    if (user.role === 'patient' && a.patientId !== user.id) throw new BadRequestException('Not your appointment');
    return view(a);
  }

  @Patch(':id/cancel')
  async cancel(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    const appt = await this.appointments.cancel(id, user);
    const offeredTo = await this.waitlist.offerFreedSlot(appt.doctorId, appt.startAt);
    return { appointment: view(appt), slotOfferedToWaitlist: offeredTo ? offeredTo.patient.name : null };
  }

  @Patch(':id/reschedule')
  async reschedule(@Param('id', ParseIntPipe) id: number, @Body() dto: RescheduleDto, @CurrentUser() user: AuthUser) {
    const { appointment, freed } = await this.appointments.reschedule(id, dto.startAt, user);
    const offeredTo = await this.waitlist.offerFreedSlot(freed.doctorId, freed.startAt);
    return { appointment: view(appointment), slotOfferedToWaitlist: offeredTo ? offeredTo.patient.name : null };
  }

  @Roles('reception', 'owner', 'doctor')
  @Patch(':id/status')
  async status(@Param('id', ParseIntPipe) id: number, @Body() dto: StatusDto, @CurrentUser() user: AuthUser) {
    return view(await this.appointments.setStatus(id, dto.status, user));
  }
}

@Controller('patients')
export class PatientsController {
  constructor(private readonly patients: PatientsService) {}

  @Roles('reception', 'owner')
  @Get('search')
  async search(@Query('q') q = '') {
    if (q.trim().length < 2) return [];
    return (await this.patients.search(q.trim())).map((u) => ({ id: u.id, name: u.name, phone: u.phone }));
  }
}
