import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DoctorsModule } from '../doctors/doctors.module.js';
import { Appointment, Doctor, FamilyMember, TimeOff, User, VisitNote, WaitlistEntry } from '../entities/index.js';
import { WaitlistController } from '../waitlist/waitlist.controller.js';
import { WaitlistService } from '../waitlist/waitlist.service.js';
import { AppointmentsController, DoctorPatientsController, FamilyController, PatientsController } from './appointments.controller.js';
import { AppointmentsService } from './appointments.service.js';
import { QueueController } from './queue.controller.js';
import { TimeOffController } from './time-off.controller.js';
import { PatientsService } from './patients.service.js';

/** Appointments and the waitlist live together because a cancel feeds the waitlist. */
@Module({
  imports: [TypeOrmModule.forFeature([Appointment, Doctor, FamilyMember, TimeOff, User, VisitNote, WaitlistEntry]), DoctorsModule],
  controllers: [AppointmentsController, DoctorPatientsController, PatientsController, FamilyController, QueueController, TimeOffController, WaitlistController],
  providers: [AppointmentsService, PatientsService, WaitlistService],
  exports: [AppointmentsService, WaitlistService],
})
export class BookingModule {}
