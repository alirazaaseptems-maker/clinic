import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { BookingModule } from './appointments/booking.module.js';
import { AuthModule } from './auth/auth.module.js';
import { databaseOptions } from './database.js';
import { DoctorsModule } from './doctors/doctors.module.js';
import { JobsModule } from './jobs/jobs.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { StaffModule } from './staff/staff.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({ useFactory: () => databaseOptions() }),
    ScheduleModule.forRoot(),
    NotificationsModule,
    AuthModule,
    DoctorsModule,
    BookingModule,
    ReportsModule,
    JobsModule,
    StaffModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
