import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import type { AppointmentSource, AuthUser } from '../common/roles.js';
import { humanDateTime, normDateTime, nowLocal, todayLocal } from '../common/time.js';
import { ScheduleService } from '../doctors/schedule.service.js';
import { Appointment, Doctor, User, WaitlistEntry } from '../entities/index.js';
import { NotificationsService } from '../notifications/notifications.service.js';

function isDuplicate(e: unknown): boolean {
  const err = e as { code?: string; driverError?: { code?: string } };
  return err?.code === 'ER_DUP_ENTRY' || err?.driverError?.code === 'ER_DUP_ENTRY';
}

export interface BookInput {
  doctorId: number;
  startAt: string;
  patient: User;
  source: AppointmentSource;
  bookedById: number;
  reason?: string | null;
  /** Patient bookings are limited to one live visit per doctor per day. Staff can skip this. */
  enforceDailyLimit?: boolean;
}

@Injectable()
export class AppointmentsService {
  constructor(
    @InjectRepository(Appointment) private readonly repo: Repository<Appointment>,
    @InjectRepository(Doctor) private readonly doctors: Repository<Doctor>,
    private readonly schedule: ScheduleService,
    private readonly notifications: NotificationsService,
    private readonly dataSource: DataSource,
  ) {}

  async findOne(id: number) {
    const a = await this.repo.findOneBy({ id });
    if (!a) throw new NotFoundException('Appointment not found');
    return a;
  }

  private async insert(m: EntityManager, input: BookInput, rescheduledFromId: number | null = null) {
    const startAt = normDateTime(input.startAt);
    const doctor = await this.schedule.getDoctor(input.doctorId);
    const endAt = await this.schedule.assertBookable(doctor, startAt, input.patient.id);

    if (input.enforceDailyLimit) {
      const same = await m
        .getRepository(Appointment)
        .createQueryBuilder('a')
        .where('a.patientId = :p AND a.doctorId = :d AND a.slotLock = 1', { p: input.patient.id, d: doctor.id })
        .andWhere('a.startAt BETWEEN :f AND :t', { f: `${startAt.slice(0, 10)} 00:00:00`, t: `${startAt.slice(0, 10)} 23:59:59` })
        .andWhere(rescheduledFromId ? 'a.id <> :old' : '1=1', { old: rescheduledFromId })
        .getCount();
      if (same > 0) throw new ConflictException('You already have a visit with this doctor that day');
    }

    try {
      const saved = await m.getRepository(Appointment).save(
        m.getRepository(Appointment).create({
          doctorId: doctor.id,
          patientId: input.patient.id,
          startAt,
          endAt,
          status: 'booked',
          slotLock: 1,
          source: input.source,
          reason: input.reason ?? null,
          bookedById: input.bookedById,
          rescheduledFromId,
          bookedAtLocal: nowLocal(),
        }),
      );
      // A patient who books that doctor and day no longer needs their waitlist place.
      await m.getRepository(WaitlistEntry).update(
        { patientId: input.patient.id, doctorId: doctor.id, date: startAt.slice(0, 10), status: In(['waiting']) },
        { status: 'removed', note: 'Booked a slot directly' },
      );
      return saved;
    } catch (e) {
      if (isDuplicate(e)) throw new ConflictException('Sorry, someone just took that slot. Please pick another.');
      throw e;
    }
  }

  async book(input: BookInput) {
    const saved = await this.dataSource.transaction((m) => this.insert(m, input));
    const appt = await this.findOne(saved.id);
    await this.notifications.notify(
      appt.patient,
      'confirmation',
      `Booked: ${humanDateTime(appt.startAt)} with Dr ${appt.doctor.user.name}${appt.doctor.room ? `, ${appt.doctor.room}` : ''}. Ref #${appt.id}. To cancel or change, use the app or call the clinic.`,
      appt.id,
    );
    return appt;
  }

  private canManage(user: AuthUser, appt: Appointment) {
    if (user.role === 'owner' || user.role === 'reception') return true;
    if (user.role === 'patient') return appt.patientId === user.id;
    if (user.role === 'doctor') return appt.doctor.userId === user.id;
    return false;
  }

  async cancel(id: number, user: AuthUser) {
    const appt = await this.findOne(id);
    if (!this.canManage(user, appt) || user.role === 'doctor') throw new ForbiddenException('You cannot cancel this visit');
    if (appt.status !== 'booked') throw new BadRequestException('Only a booked visit can be cancelled');
    if (user.role === 'patient' && appt.startAt <= nowLocal()) {
      throw new BadRequestException('This visit has already started. Please call the clinic.');
    }
    const byPatient = user.role === 'patient';
    await this.repo.update(
      { id },
      { status: 'cancelled', slotLock: null, cancelledAt: nowLocal(), cancelledBy: byPatient ? 'patient' : 'staff' },
    );
    await this.notifications.notify(
      appt.patient,
      'cancellation',
      byPatient
        ? `Your visit on ${humanDateTime(appt.startAt)} with Dr ${appt.doctor.user.name} is cancelled.`
        : `The clinic cancelled your visit on ${humanDateTime(appt.startAt)} with Dr ${appt.doctor.user.name}. Please book a new time in the app or call us.`,
      appt.id,
    );
    return this.findOne(id);
  }

  async reschedule(id: number, newStart: string, user: AuthUser) {
    const old = await this.findOne(id);
    if (!this.canManage(user, old) || user.role === 'doctor') throw new ForbiddenException('You cannot change this visit');
    if (old.status !== 'booked') throw new BadRequestException('Only a booked visit can be moved');
    const startAt = normDateTime(newStart);
    if (startAt === old.startAt) throw new BadRequestException('Pick a different time');

    const created = await this.dataSource.transaction(async (m) => {
      // Free the old slot first so a move within the same day isn't blocked by the daily limit.
      await m.update(Appointment, { id }, { status: 'cancelled', slotLock: null, cancelledAt: nowLocal(), cancelledBy: user.role === 'patient' ? 'patient' : 'staff' });
      return this.insert(
        m,
        {
          doctorId: old.doctorId,
          startAt,
          patient: old.patient,
          source: old.source,
          bookedById: user.id,
          reason: old.reason,
          enforceDailyLimit: user.role === 'patient',
        },
        old.id,
      );
    });
    const appt = await this.findOne(created.id);
    await this.notifications.notify(
      appt.patient,
      'reschedule',
      `Moved: your visit with Dr ${appt.doctor.user.name} is now ${humanDateTime(appt.startAt)} (was ${humanDateTime(old.startAt)}). Ref #${appt.id}.`,
      appt.id,
    );
    return { appointment: appt, freed: { doctorId: old.doctorId, startAt: old.startAt } };
  }

  async setStatus(id: number, status: 'booked' | 'checked_in' | 'completed' | 'no_show', user: AuthUser) {
    const appt = await this.findOne(id);
    if (user.role === 'patient' || !this.canManage(user, appt)) throw new ForbiddenException('You cannot change this visit');
    if (appt.status === 'cancelled') throw new BadRequestException('This visit was cancelled');
    if (status !== 'booked' && status !== 'checked_in' && appt.startAt.slice(0, 10) > todayLocal()) {
      throw new BadRequestException('This visit is on a later day');
    }
    await this.repo.update({ id }, { status });
    return this.findOne(id);
  }

  async mine(patientId: number) {
    const list = await this.repo.find({ where: { patientId }, order: { startAt: 'DESC' }, take: 100 });
    const now = nowLocal();
    const upcoming = list.filter((a) => a.status === 'booked' && a.startAt > now).reverse();
    const past = list.filter((a) => !(a.status === 'booked' && a.startAt > now));
    return { upcoming: upcoming.map(view), past: past.map(view) };
  }

  async day(date: string, doctorId?: number) {
    const qb = this.repo
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.patient', 'patient')
      .leftJoinAndSelect('a.doctor', 'doctor')
      .leftJoinAndSelect('doctor.user', 'doctorUser')
      .where('a.startAt BETWEEN :f AND :t', { f: `${date} 00:00:00`, t: `${date} 23:59:59` })
      .orderBy('a.startAt', 'ASC');
    if (doctorId) qb.andWhere('a.doctorId = :doctorId', { doctorId });
    return (await qb.getMany()).map(view);
  }

  async doctorIdForUser(userId: number) {
    const d = await this.doctors.findOneBy({ userId });
    if (!d) throw new ForbiddenException('No doctor profile for this account');
    return d.id;
  }
}

export function view(a: Appointment) {
  return {
    id: a.id,
    startAt: a.startAt,
    endAt: a.endAt,
    status: a.status,
    source: a.source,
    reason: a.reason,
    rescheduledFromId: a.rescheduledFromId,
    cancelledBy: a.cancelledBy,
    doctor: { id: a.doctor.id, name: a.doctor.user?.name, specialty: a.doctor.specialty, room: a.doctor.room },
    patient: { id: a.patient.id, name: a.patient.name, phone: a.patient.phone },
  };
}
