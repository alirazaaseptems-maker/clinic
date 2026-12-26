import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Like, Repository } from 'typeorm';
import { normalisePhone } from '../auth/auth.service.js';
import { ageFrom } from '../common/time.js';
import { Appointment, FamilyMember, User } from '../entities/index.js';
import { view } from './appointments.service.js';
import type { FamilyMemberDto, NewPatientDto, PatientDto } from './dto.js';

/** Finds or creates patient records for the front desk. */
@Injectable()
export class PatientsService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(FamilyMember) private readonly members: Repository<FamilyMember>,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
  ) {}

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

  /** The family member a booking is for, or null for the account holder. */
  async familyMember(userId: number, id?: number | null): Promise<FamilyMember | null> {
    if (!id) return null;
    const m = await this.members.findOneBy({ id, userId, active: true });
    if (!m) throw new NotFoundException('That family member is not on this account');
    return m;
  }

  async family(userId: number) {
    return (await this.members.find({ where: { userId, active: true }, order: { id: 'ASC' } })).map(memberView);
  }

  async addFamily(userId: number, dto: FamilyMemberDto) {
    await this.patient(userId);
    if ((await this.members.countBy({ userId, active: true })) >= 12) throw new BadRequestException('You can add up to 12 people');
    return memberView(
      await this.members.save(
        this.members.create({ userId, name: dto.name.trim(), relation: dto.relation, birthYear: dto.birthYear ?? null, gender: dto.gender ?? null }),
      ),
    );
  }

  async removeFamily(userId: number, id: number) {
    const m = await this.familyMember(userId, id);
    const live = await this.appointments.countBy({ familyMemberId: id, status: In(['booked', 'checked_in', 'with_doctor']) });
    if (live) throw new BadRequestException(`${m!.name} still has a visit booked. Cancel it first.`);
    await this.members.update({ id }, { active: false });
    return { ok: true };
  }

  async withFamily(users: User[]) {
    const all = users.length ? await this.members.find({ where: { userId: In(users.map((u) => u.id)), active: true } }) : [];
    return users.map((u) => ({ id: u.id, name: u.name, phone: u.phone, family: all.filter((m) => m.userId === u.id).map(memberView) }));
  }

  async list(q: string) {
    const users = q ? await this.search(q) : await this.users.find({ where: { role: 'patient' }, order: { id: 'DESC' }, take: 40 });
    if (!users.length) return [];
    const stats = await this.appointments
      .createQueryBuilder('a')
      .select('a.patientId', 'patientId')
      .addSelect("SUM(a.status = 'completed')", 'seen')
      .addSelect("SUM(a.status = 'no_show')", 'missed')
      .addSelect("MAX(CASE WHEN a.status = 'completed' THEN a.startAt END)", 'lastSeen')
      .where('a.patientId IN (:...ids)', { ids: users.map((u) => u.id) })
      .groupBy('a.patientId')
      .getRawMany<{ patientId: number; seen: string; missed: string; lastSeen: string | null }>();
    return users.map((u) => {
      const s = stats.find((x) => Number(x.patientId) === u.id);
      return { ...personView(u), seen: Number(s?.seen ?? 0), missed: Number(s?.missed ?? 0), lastSeen: s?.lastSeen ? String(s.lastSeen) : null };
    });
  }

  /** Contact details and visits for the front desk. Doctors' notes are left out on purpose. */
  async record(id: number) {
    const u = await this.patient(id);
    const visits = await this.appointments.find({ where: { patientId: id }, order: { startAt: 'DESC' }, take: 100 });
    return { patient: personView(u), family: await this.family(id), visits: visits.map(view) };
  }

  /** Registers a patient without booking anything. They can set a password later with a code. */
  async create(dto: NewPatientDto) {
    const phone = normalisePhone(dto.phone);
    const existing = await this.users.findOneBy({ phone });
    if (existing) throw new BadRequestException(existing.role === 'patient' ? `That phone number already belongs to ${existing.name}` : 'That phone number belongs to a staff account');
    const u = await this.users.save(this.users.create({ name: dto.name.trim(), phone, role: 'patient', passwordHash: null, birthYear: dto.birthYear ?? null, gender: dto.gender ?? null }));
    return { ...personView(u), family: [] };
  }

  async update(id: number, dto: PatientDto) {
    const u = await this.patient(id);
    if (dto.phone && dto.phone !== u.phone) {
      if (await this.users.findOneBy({ phone: dto.phone })) throw new BadRequestException('Another account already uses that phone number');
      await this.users.update({ id }, { phone: dto.phone, tokenVersion: u.tokenVersion + 1 });
    }
    const set = { ...(dto.name ? { name: dto.name.trim() } : {}), ...(dto.birthYear !== undefined ? { birthYear: dto.birthYear } : {}), ...(dto.gender !== undefined ? { gender: dto.gender } : {}) };
    if (Object.keys(set).length) await this.users.update({ id }, set);
    return personView(await this.patient(id));
  }

  private async patient(id: number) {
    const u = await this.users.findOneBy({ id, role: 'patient' });
    if (!u) throw new NotFoundException('Patient not found');
    return u;
  }
}

const memberView = (m: FamilyMember) => ({ id: m.id, name: m.name, relation: m.relation, birthYear: m.birthYear, gender: m.gender, age: ageFrom(m.birthYear) });
const personView = (u: User) => ({ id: u.id, name: u.name, phone: u.phone, birthYear: u.birthYear, gender: u.gender, age: ageFrom(u.birthYear) });
