import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Appointment, Doctor, TimeOff, WaitlistEntry, WorkingHours } from '../entities/index.js';
import { DoctorsController } from './doctors.controller.js';
import { DoctorsService } from './doctors.service.js';
import { ScheduleService } from './schedule.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Doctor, WorkingHours, TimeOff, Appointment, WaitlistEntry])],
  controllers: [DoctorsController],
  providers: [DoctorsService, ScheduleService],
  exports: [DoctorsService, ScheduleService],
})
export class DoctorsModule {}
