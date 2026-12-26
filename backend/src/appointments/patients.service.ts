import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Like, Repository } from 'typeorm';
import { normalisePhone } from '../auth/auth.service.js';
import { User } from '../entities/index.js';

/** Finds or creates patient records for the front desk. */
@Injectable()
export class PatientsService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  async resolve(input: { patientId?: number; phone?: string; name?: string }): Promise<User> {
    if (input.patientId) {
      const u = await this.users.findOneBy({ id: input.patientId, role: 'patient' });
      if (!u) throw new NotFoundException('Patient not found');
      return u;
    }
    if (!input.phone) throw new BadRequestException('Give the patient\'s phone number');
    const phone = normalisePhone(input.phone);
    const existing = await this.users.findOneBy({ phone });
    if (existing) {
      if (existing.role !== 'patient') throw new BadRequestException('That phone number belongs to a staff account');
      return existing;
    }
    if (!input.name) throw new BadRequestException('New patient: please add their name');
    return this.users.save(this.users.create({ name: input.name, phone, role: 'patient', passwordHash: null }));
  }

  search(q: string) {
    const term = `%${q.replace(/[%_]/g, '')}%`;
    return this.users.find({
      where: [
        { role: 'patient', phone: Like(term) },
        { role: 'patient', name: Like(term) },
      ],
      take: 20,
      order: { name: 'ASC' },
    });
  }
}
