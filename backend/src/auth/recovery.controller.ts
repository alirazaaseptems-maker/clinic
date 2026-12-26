import { Body, Controller, ForbiddenException, HttpCode, NotFoundException, Param, ParseIntPipe, Post } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsString, Length } from 'class-validator';
import { Repository } from 'typeorm';
import { User } from '../entities/index.js';
import { AuthService } from './auth.service.js';
import { CodesService } from './codes.service.js';
import { Roles } from './decorators.js';

export class StaffPasswordDto {
  @IsString()
  @Length(6, 72, { message: 'Use a password of 6 to 72 characters' })
  password: string;
}

/** Help for people who can't get in, given in person at the clinic. */
@Controller()
export class RecoveryController {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly auth: AuthService,
    private readonly codes: CodesService,
  ) {}

  /** Front desk reads this code out to a patient at the counter. It never works for staff accounts. */
  @Roles('reception', 'owner')
  @Post('patients/:id/sign-in-code')
  async patientCode(@Param('id', ParseIntPipe) id: number) {
    const u = await this.users.findOneBy({ id, role: 'patient', active: true });
    if (!u) throw new NotFoundException('Patient not found');
    return { code: await this.codes.issue(u.phone), validMinutes: 15 };
  }

  @Roles('owner')
  @Post('staff/:id/password')
  @HttpCode(200)
  async staffPassword(@Param('id', ParseIntPipe) id: number, @Body() dto: StaffPasswordDto) {
    const u = await this.users.findOneBy({ id });
    if (!u) throw new NotFoundException('Staff member not found');
    if (u.role === 'patient' || u.role === 'owner') throw new ForbiddenException('Owners and patients reset their own password');
    await this.auth.setPassword(u, dto.password);
    return { ok: true };
  }
}
