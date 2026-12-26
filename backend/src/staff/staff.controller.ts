import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { CreateStaffDto, SetActiveDto, UpdateDoctorDto } from './dto.js';
import { StaffService } from './staff.service.js';

@Roles('owner')
@Controller('staff')
export class StaffController {
  constructor(private readonly staff: StaffService) {}

  @Get()
  list() {
    return this.staff.list();
  }

  @Post()
  create(@Body() dto: CreateStaffDto) {
    return this.staff.create(dto);
  }

  @Patch('doctors/:id')
  updateDoctor(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateDoctorDto) {
    return this.staff.updateDoctor(id, dto);
  }

  @Patch(':id/active')
  setActive(@Param('id', ParseIntPipe) id: number, @Body() dto: SetActiveDto) {
    return this.staff.setActive(id, dto.active);
  }
}
