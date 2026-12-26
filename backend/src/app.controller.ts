import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/decorators.js';
import { clinicTimeZone, nowLocal } from './common/time.js';

@Controller()
export class AppController {
  @Public()
  @Get('health')
  health() {
    return { ok: true, clinicTime: nowLocal(), timeZone: clinicTimeZone(), clinicName: process.env.CLINIC_NAME || 'Clinic' };
  }
}
