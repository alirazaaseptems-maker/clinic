import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DoctorsModule } from '../doctors/doctors.module.js';
import { Appointment, Doctor, User, WaitlistEntry } from '../entities/index.js';
import { WaitlistController } from '../waitlist/waitlist.controller.js';
import { WaitlistService } from '../waitlist/waitlist.service.js';
import { AppointmentsController, PatientsController } from './appointments.controller.js';
import { AppointmentsService } from './appointments.service.js';
import { PatientsService } from './patients.service.js';

/** Appointments and the waitlist live together because a cancel feeds the waitlist. */
@Module({
  imports: [TypeOrmModule.forFeature([Appointment, Doctor, User, WaitlistEntry]), DoctorsModule],
  controllers: [AppointmentsController, PatientsController, WaitlistController],
  providers: [AppointmentsService, PatientsService, WaitlistService],
  exports: [AppointmentsService, WaitlistService],
})
export class BookingModule {}
