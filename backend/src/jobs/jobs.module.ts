import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingModule } from '../appointments/booking.module.js';
import { Appointment, Notification, User } from '../entities/index.js';
import { ReportsModule } from '../reports/reports.module.js';
import { JobsController } from './jobs.controller.js';
import { JobsService } from './jobs.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Appointment, Notification, User]), BookingModule, ReportsModule],
  controllers: [JobsController],
  providers: [JobsService],
})
export class JobsModule {}
