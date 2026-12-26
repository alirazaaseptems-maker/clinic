import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../common/roles.js';
import { isValidDate, todayLocal } from '../common/time.js';
import { WaitlistService } from '../waitlist/waitlist.service.js';
import { AppointmentsService, view } from './appointments.service.js';
import { BookDto, DeskBookDto, FamilyMemberDto, NoteDto, NewPatientDto, PatientDto, PaymentDto, RescheduleDto, StatusDto } from './dto.js';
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
      familyMember: await this.patients.familyMember(patient.id, dto.familyMemberId),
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
    const patient = await this.patients.resolve(dto);
    const appt = await this.appointments.book({
      doctorId: dto.doctorId,
      startAt: dto.startAt,
      patient,
      familyMember: await this.patients.familyMember(patient.id, dto.familyMemberId),
      source: dto.source,
      bookedById: user.id,
      reason: dto.reason,
      includeRunning: true,
      extra: dto.extra,
    });
    if (dto.checkIn && appt.startAt.slice(0, 10) === todayLocal()) return view(await this.appointments.setStatus(appt.id, 'checked_in', user));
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
    if (user.role === 'patient' && a.patientId !== user.id) throw new ForbiddenException('Not your visit');
    if (user.role === 'doctor' && a.doctor.userId !== user.id) throw new ForbiddenException('Not your visit');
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

  @Roles('reception', 'owner')
  @Patch(':id/payment')
  async payment(@Param('id', ParseIntPipe) id: number, @Body() dto: PaymentDto) {
    return view(await this.appointments.setPayment(id, dto.amount, dto.method));
  }

  /** The visit, the doctor's note and earlier visits. Only the doctor seeing the patient. */
  @Roles('doctor')
  @Get(':id/visit')
  visit(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.appointments.visit(id, user);
  }

  @Roles('doctor')
  @Put(':id/note')
  note(@Param('id', ParseIntPipe) id: number, @Body() dto: NoteDto, @CurrentUser() user: AuthUser) {
    return this.appointments.saveNote(id, dto, user);
  }
}

/** The doctor's own patient list and histories. */
@Roles('doctor')
@Controller('my-patients')
export class DoctorPatientsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser, @Query('q') q = '') {
    return this.appointments.doctorPatients(await this.appointments.doctorIdForUser(user.id), q.trim());
  }

  @Get(':id')
  async history(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Query('member') member?: string) {
    return this.appointments.patientHistory(await this.appointments.doctorIdForUser(user.id), id, Number(member) || null);
  }
}

@Controller('patients')
export class PatientsController {
  constructor(private readonly patients: PatientsService) {}

  @Roles('reception', 'owner')
  @Get('search')
  async search(@Query('q') q = '') {
    if (q.trim().length < 2) return [];
    return this.patients.withFamily(await this.patients.search(q.trim()));
  }

  /** The front desk's patient list: matches for q, or the newest patients. */
  @Roles('reception', 'owner')
  @Get()
  list(@Query('q') q = '') {
    return this.patients.list(q.trim());
  }

  @Roles('reception', 'owner')
  @Post()
  create(@Body() dto: NewPatientDto) {
    return this.patients.create(dto);
  }

  @Roles('reception', 'owner')
  @Get(':id')
  record(@Param('id', ParseIntPipe) id: number) {
    return this.patients.record(id);
  }

  @Roles('reception', 'owner')
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: PatientDto) {
    return this.patients.update(id, dto);
  }

  @Roles('reception', 'owner')
  @Post(':id/family')
  addFamily(@Param('id', ParseIntPipe) id: number, @Body() dto: FamilyMemberDto) {
    return this.patients.addFamily(id, dto);
  }
}

/** Patients manage the people they book for. */
@Roles('patient')
@Controller('family')
export class FamilyController {
  constructor(private readonly patients: PatientsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.patients.family(user.id);
  }

  @Post()
  add(@CurrentUser() user: AuthUser, @Body() dto: FamilyMemberDto) {
    return this.patients.addFamily(user.id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.patients.removeFamily(user.id, id);
  }
}
