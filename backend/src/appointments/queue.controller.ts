import { BadRequestException, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { CurrentUser, Public, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../common/roles.js';
import { AppointmentsService, view } from './appointments.service.js';

@Controller('queue')
export class QueueController {
  constructor(private readonly appointments: AppointmentsService) {}

  /** Waiting-room screen. Public, so it only ever has token numbers. */
  @Public()
  @Get('display')
  display() {
    return this.appointments.display();
  }

  @Roles('patient')
  @Get('mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.appointments.myQueue(user.id);
  }

  /** Brings in the next patient waiting. The front desk says which doctor. */
  @Roles('doctor', 'reception', 'owner')
  @Post('next')
  @HttpCode(200)
  async next(@CurrentUser() user: AuthUser, @Query('doctorId') doctorId?: string) {
    const id = user.role === 'doctor' ? await this.appointments.doctorIdForUser(user.id) : Number(doctorId);
    if (!id) throw new BadRequestException('Choose a doctor');
    return view(await this.appointments.start(id));
  }
}
