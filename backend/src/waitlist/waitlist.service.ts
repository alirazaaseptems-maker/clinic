import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThan, LessThanOrEqual, Repository } from 'typeorm';
import { AppointmentsService } from '../appointments/appointments.service.js';
import { addMinutes, humanDateTime, humanTime, isValidDate, normDateTime, nowLocal, todayLocal } from '../common/time.js';
import { ScheduleService } from '../doctors/schedule.service.js';
import { User, WaitlistEntry } from '../entities/index.js';
import { NotificationsService } from '../notifications/notifications.service.js';

/**
 * Waitlist rules:
 * - A patient waits for a doctor on a given day.
 * - When a slot frees up (a cancel, a move), the patient who joined first gets an
 *   offer that holds the slot for WAITLIST_HOLD_MINUTES (30 by default, never past
 *   the slot itself). Nobody else can book it while it's held.
 * - They accept in the app and it's booked. If they decline or let it lapse,
 *   the slot goes to the next person, and they leave the waitlist (they can rejoin).
 */
@Injectable()
export class WaitlistService {
  private readonly logger = new Logger(WaitlistService.name);

  constructor(
    @InjectRepository(WaitlistEntry) private readonly repo: Repository<WaitlistEntry>,
    private readonly schedule: ScheduleService,
    private readonly appointments: AppointmentsService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) {}

  private holdMinutes() {
    return Number(this.config.get('WAITLIST_HOLD_MINUTES') ?? 30) || 30;
  }

  async join(patient: User, doctorId: number, date: string, note?: string) {
    if (!isValidDate(date)) throw new BadRequestException('Date must look like 2026-12-31');
    if (date < todayLocal()) throw new BadRequestException('That day has passed');
    const doctor = await this.schedule.getDoctor(doctorId);
    if ((await this.schedule.allSlots(doctor, date)).length === 0) {
      throw new BadRequestException('The doctor does not work that day');
    }
    const existing = await this.repo.findOneBy({ patientId: patient.id, doctorId, date, status: In(['waiting', 'offered']) });
    if (existing) throw new ConflictException('You are already on the waitlist for that day');
    const entry = await this.repo.save(
      this.repo.create({ patientId: patient.id, doctorId, date, note: note ?? null, status: 'waiting', joinedAtLocal: nowLocal() }),
    );
    return this.findOne(entry.id);
  }

  async findOne(id: number) {
    const e = await this.repo.findOneBy({ id });
    if (!e) throw new NotFoundException('Waitlist entry not found');
    return e;
  }

  /**
   * Called whenever a slot frees up. Offers it to the next waiting patient.
   * Returns the entry that got the offer, or null if nobody is waiting.
   */
  async offerFreedSlot(doctorId: number, startAtRaw: string): Promise<WaitlistEntry | null> {
    const startAt = normDateTime(startAtRaw);
    const now = nowLocal();
    if (startAt <= addMinutes(now, 10)) return null; // too late for anyone to make it
    const date = startAt.slice(0, 10);
    const free = await this.schedule.freeSlots(doctorId, date);
    if (!free.some((s) => s.startAt === startAt)) return null;

    const waiting = await this.repo.find({ where: { doctorId, date, status: 'waiting' }, order: { id: 'ASC' } });
    for (const entry of waiting) {
      const expires = [addMinutes(now, this.holdMinutes()), addMinutes(startAt, -5)].sort()[0];
      // Claim the entry atomically so two frees can't offer to the same person.
      const res = await this.repo.update(
        { id: entry.id, status: 'waiting' },
        { status: 'offered', offeredStartAt: startAt, offerExpiresAt: expires },
      );
      if (!res.affected) continue;
      const doctorName = entry.doctor.user.name;
      await this.notifications.notify(
        entry.patient,
        'waitlist_offer',
        `A slot opened with Dr ${doctorName}: ${humanDateTime(startAt)}. It's held for you until ${humanTime(expires)}. Open the app to take it.`,
      );
      this.logger.log(`Offered ${startAt} (doctor ${doctorId}) to waitlist entry ${entry.id}`);
      return this.findOne(entry.id);
    }
    return null;
  }

  async accept(id: number, user: { id: number; role: string }) {
    const entry = await this.findOne(id);
    if (user.role === 'patient' && entry.patientId !== user.id) throw new ForbiddenException();
    if (entry.status !== 'offered' || !entry.offeredStartAt) throw new BadRequestException('There is no open offer here');
    if ((entry.offerExpiresAt ?? '') <= nowLocal()) {
      await this.lapse(entry, 'expired');
      throw new BadRequestException('Sorry, this offer has expired');
    }
    try {
      const appt = await this.appointments.book({
        doctorId: entry.doctorId,
        startAt: entry.offeredStartAt,
        patient: entry.patient,
        source: 'waitlist',
        bookedById: user.id,
        reason: entry.note,
      });
      await this.repo.update({ id }, { status: 'booked', appointmentId: appt.id });
      return { entry: await this.findOne(id), appointment: appt };
    } catch (e) {
      if (e instanceof ConflictException) await this.repo.update({ id }, { status: 'expired', note: 'Slot was no longer free' });
      throw e;
    }
  }

  async decline(id: number, user: { id: number; role: string }) {
    const entry = await this.findOne(id);
    if (user.role === 'patient' && entry.patientId !== user.id) throw new ForbiddenException();
    if (entry.status !== 'offered') throw new BadRequestException('There is no open offer here');
    await this.lapse(entry, 'declined');
    return this.findOne(id);
  }

  async remove(id: number, user: { id: number; role: string }) {
    const entry = await this.findOne(id);
    if (user.role === 'patient' && entry.patientId !== user.id) throw new ForbiddenException();
    if (!['waiting', 'offered'].includes(entry.status)) throw new BadRequestException('This entry is already closed');
    if (entry.status === 'offered') {
      await this.lapse(entry, 'removed');
    } else {
      await this.repo.update({ id }, { status: 'removed' });
    }
    return this.findOne(id);
  }

  /** Front desk: hold a specific free slot for a specific waiting patient. */
  async offerSpecific(id: number, startAtRaw: string) {
    const entry = await this.findOne(id);
    if (entry.status !== 'waiting') throw new BadRequestException('This patient is not waiting');
    const startAt = normDateTime(startAtRaw);
    const free = await this.schedule.freeSlots(entry.doctorId, startAt.slice(0, 10));
    if (!free.some((s) => s.startAt === startAt)) throw new ConflictException('That slot is not free');
    const now = nowLocal();
    const expires = [addMinutes(now, this.holdMinutes()), addMinutes(startAt, -5)].sort()[0];
    if (expires <= now) throw new BadRequestException('That slot is too soon to hold');
    await this.repo.update({ id }, { status: 'offered', offeredStartAt: startAt, offerExpiresAt: expires });
    await this.notifications.notify(
      entry.patient,
      'waitlist_offer',
      `A slot opened with Dr ${entry.doctor.user.name}: ${humanDateTime(startAt)}. It's held for you until ${humanTime(expires)}. Open the app to take it.`,
    );
    return this.findOne(id);
  }

  private async lapse(entry: WaitlistEntry, status: 'expired' | 'declined' | 'removed') {
    const res = await this.repo.update({ id: entry.id, status: 'offered' }, { status });
    if (!res.affected) return;
    if (status === 'expired') {
      await this.notifications.notify(
        entry.patient,
        'waitlist_expired',
        `The slot with Dr ${entry.doctor.user.name} at ${humanDateTime(entry.offeredStartAt!)} went to the next patient. You can join the waitlist again in the app.`,
      );
    }
    if (entry.offeredStartAt) await this.offerFreedSlot(entry.doctorId, entry.offeredStartAt);
  }

  /** Run every minute by the jobs service. */
  async expireOffers() {
    const due = await this.repo.find({ where: { status: 'offered', offerExpiresAt: LessThanOrEqual(nowLocal()) } });
    for (const entry of due) await this.lapse(entry, 'expired');
    const stale = await this.repo.update({ status: 'waiting', date: LessThan(todayLocal()) }, { status: 'expired' });
    return { expiredOffers: due.length, closedPastDays: stale.affected ?? 0 };
  }

  mine(patientId: number) {
    return this.repo.find({ where: { patientId }, order: { id: 'DESC' }, take: 50 });
  }

  list(date: string, doctorId?: number) {
    return this.repo.find({
      where: { date, ...(doctorId ? { doctorId } : {}), status: In(['waiting', 'offered']) },
      order: { id: 'ASC' },
    });
  }
}

export function waitlistView(e: WaitlistEntry) {
  return {
    id: e.id,
    date: e.date,
    status: e.status,
    offeredStartAt: e.offeredStartAt,
    offerExpiresAt: e.offerExpiresAt,
    appointmentId: e.appointmentId,
    note: e.note,
    joinedAt: e.joinedAtLocal,
    doctor: { id: e.doctor.id, name: e.doctor.user?.name, specialty: e.doctor.specialty },
    patient: { id: e.patient.id, name: e.patient.name, phone: e.patient.phone },
  };
}
