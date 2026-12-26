import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { DataSource, In, Not, Repository } from 'typeorm';
import { normalisePhone } from '../auth/auth.service.js';
import { Doctor, User } from '../entities/index.js';
import { CreateStaffDto, UpdateDoctorDto } from './dto.js';

@Injectable()
export class StaffService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Doctor) private readonly doctors: Repository<Doctor>,
    private readonly dataSource: DataSource,
  ) {}

  async list() {
    const staff = await this.users.find({ where: { role: Not('patient') }, order: { role: 'ASC', name: 'ASC' } });
    const docs = await this.doctors.find({ where: { userId: In(staff.map((s) => s.id).concat(0)) } });
    return staff.map((u) => {
      const d = docs.find((x) => x.userId === u.id);
      return {
        id: u.id,
        name: u.name,
        phone: u.phone,
        role: u.role,
        active: u.active,
        doctor: d ? { id: d.id, specialty: d.specialty, slotMinutes: d.slotMinutes, room: d.room, feePkr: d.feePkr, active: d.active } : null,
      };
    });
  }

  async create(dto: CreateStaffDto) {
    const phone = normalisePhone(dto.phone);
    if (await this.users.findOneBy({ phone })) throw new ConflictException('That phone number is already in use');
    if (dto.role === 'doctor' && !dto.specialty) throw new BadRequestException('Add the doctor\'s specialty');
    const passwordHash = await bcrypt.hash(dto.password, 10);
    return this.dataSource.transaction(async (m) => {
      const user = await m.save(User, m.create(User, { name: dto.name, phone, passwordHash, role: dto.role }));
      let doctorId: number | null = null;
      if (dto.role === 'doctor') {
        const d = await m.save(
          Doctor,
          m.create(Doctor, {
            userId: user.id,
            specialty: dto.specialty!,
            slotMinutes: dto.slotMinutes ?? 20,
            room: dto.room ?? null,
            feePkr: dto.feePkr ?? null,
          }),
        );
        doctorId = d.id;
      }
      return { id: user.id, name: user.name, phone: user.phone, role: user.role, doctorId };
    });
  }

  async updateDoctor(id: number, dto: UpdateDoctorDto) {
    const d = await this.doctors.findOneBy({ id });
    if (!d) throw new NotFoundException('Doctor not found');
    const { name, ...details } = dto;
    if (name) await this.users.update({ id: d.userId }, { name: name.trim() });
    if (Object.keys(details).length) await this.doctors.update({ id }, details);
    return this.doctors.findOneBy({ id });
  }

  async setActive(userId: number, active: boolean, byUserId: number) {
    if (userId === byUserId) throw new BadRequestException("You can't switch off your own account");
    const u = await this.users.findOneBy({ id: userId });
    if (!u || u.role === 'patient') throw new NotFoundException('Staff member not found');
    await this.users.update({ id: userId }, { active });
    await this.doctors.update({ userId }, { active });
    return { id: userId, active };
  }
}
