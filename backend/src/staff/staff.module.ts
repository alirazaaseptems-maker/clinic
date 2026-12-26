import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Doctor, User } from '../entities/index.js';
import { StaffController } from './staff.controller.js';
import { StaffService } from './staff.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([User, Doctor])],
  controllers: [StaffController],
  providers: [StaffService],
})
export class StaffModule {}
