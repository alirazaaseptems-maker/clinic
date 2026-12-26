import { BadRequestException, Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { PatientsService } from '../appointments/patients.service.js';
import { view } from '../appointments/appointments.service.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../common/roles.js';
import { isValidDate } from '../common/time.js';
import { DeskJoinWaitlistDto, JoinWaitlistDto, OfferDto } from './dto.js';
import { WaitlistService, waitlistView } from './waitlist.service.js';

@Controller('waitlist')
export class WaitlistController {
  constructor(
    private readonly waitlist: WaitlistService,
    private readonly patients: PatientsService,
  ) {}

  @Roles('patient')
  @Post()
  async join(@Body() dto: JoinWaitlistDto, @CurrentUser() user: AuthUser) {
    const patient = await this.patients.resolve({ patientId: user.id });
    return waitlistView(await this.waitlist.join(patient, dto.doctorId, dto.date, dto.note, await this.patients.familyMember(patient.id, dto.familyMemberId)));
  }

  @Roles('reception', 'owner')
  @Post('desk')
  async deskJoin(@Body() dto: DeskJoinWaitlistDto) {
    const patient = await this.patients.resolve(dto);
    return waitlistView(await this.waitlist.join(patient, dto.doctorId, dto.date, dto.note, await this.patients.familyMember(patient.id, dto.familyMemberId)));
  }

  @Roles('patient')
  @Get('mine')
  async mine(@CurrentUser() user: AuthUser) {
    return (await this.waitlist.mine(user.id)).map(waitlistView);
  }

  @Roles('reception', 'owner')
  @Get()
  async list(@Query('date') date?: string, @Query('doctorId') doctorId?: string) {
    if (date && !isValidDate(date)) throw new BadRequestException('Date must look like 2026-12-31');
    return (await this.waitlist.list(date || undefined, Number(doctorId) || undefined)).map(waitlistView);
  }

  @Post(':id/accept')
  async accept(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    const { entry, appointment } = await this.waitlist.accept(id, user);
    return { entry: waitlistView(entry), appointment: view(appointment) };
  }

  @Post(':id/decline')
  async decline(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return waitlistView(await this.waitlist.decline(id, user));
  }

  @Roles('reception', 'owner')
  @Post(':id/offer')
  async offer(@Param('id', ParseIntPipe) id: number, @Body() dto: OfferDto) {
    return waitlistView(await this.waitlist.offerSpecific(id, dto.startAt));
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    if (user.role === 'doctor') throw new BadRequestException('Ask the front desk to change the waitlist');
    return waitlistView(await this.waitlist.remove(id, user));
  }
}
