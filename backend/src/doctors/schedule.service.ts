import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThan, MoreThanOrEqual, Repository } from 'typeorm';
import { addMinutes, isValidDate, nowLocal, normTime, weekday } from '../common/time.js';
import { Appointment, Doctor, TimeOff, WaitlistEntry, WorkingHours } from '../entities/index.js';

export interface Slot {
  startAt: string;
  endAt: string;
}

/**
 * Works out a doctor's slots for a day from their working hours, and which of
 * them are still free. Used by booking, the waitlist and the morning report.
 */
@Injectable()
export class ScheduleService {
  constructor(
    @InjectRepository(Doctor) private readonly doctors: Repository<Doctor>,
    @InjectRepository(WorkingHours) private readonly hours: Repository<WorkingHours>,
    @InjectRepository(TimeOff) private readonly timeOff: Repository<TimeOff>,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    @InjectRepository(WaitlistEntry) private readonly waitlist: Repository<WaitlistEntry>,
  ) {}

  async getDoctor(id: number): Promise<Doctor> {
    const doctor = await this.doctors.findOne({ where: { id }, relations: { hours: true, timeOff: true } });
    if (!doctor) throw new NotFoundException('Doctor not found');
    return doctor;
  }

  /** True when the doctor has booked that day off. */
  async isAway(doctor: Doctor, date: string): Promise<boolean> {
    const off = doctor.timeOff ?? (await this.timeOff.find({ where: { doctorId: doctor.id } }));
    return off.some((t) => t.fromDate <= date && date <= t.toDate);
  }

  /** Every slot the doctor works on that date, ignoring bookings. */
  async allSlots(doctor: Doctor, date: string): Promise<Slot[]> {
    if (!isValidDate(date)) throw new BadRequestException('Date must look like 2026-12-31');
    const sessions =
      doctor.hours ?? (await this.hours.find({ where: { doctorId: doctor.id } }));
    if (await this.isAway(doctor, date)) return [];
    const day = weekday(date);
    const slots: Slot[] = [];
    for (const s of sessions.filter((h) => h.weekday === day).sort((a, b) => a.startTime.localeCompare(b.startTime))) {
      const end = `${date} ${normTime(s.endTime)}`;
      let start = `${date} ${normTime(s.startTime)}`;
      while (addMinutes(start, doctor.slotMinutes) <= end) {
        slots.push({ startAt: start, endAt: addMinutes(start, doctor.slotMinutes) });
        start = addMinutes(start, doctor.slotMinutes);
      }
    }
    return slots;
  }

  /** Start times already taken by a live appointment. */
  async takenStarts(doctorId: number, date: string): Promise<Set<string>> {
    const rows = await this.appointments
      .createQueryBuilder('a')
      .select('a.startAt', 'startAt')
      .where('a.doctorId = :doctorId', { doctorId })
      .andWhere('a.slotLock = 1')
      .andWhere('a.startAt >= :from AND a.startAt < :to', { from: `${date} 00:00:00`, to: `${date} 23:59:59` })
      .getRawMany<{ startAt: string }>();
    return new Set(rows.map((r) => String(r.startAt)));
  }

  /** Slots held for a waitlisted patient while their offer is open. Map of startAt → patientId. */
  async heldStarts(doctorId: number, date: string): Promise<Map<string, number>> {
    const offers = await this.waitlist.find({
      where: { doctorId, date, status: 'offered', offerExpiresAt: MoreThan(nowLocal()) },
    });
    return new Map(offers.filter((o) => o.offeredStartAt).map((o) => [o.offeredStartAt as string, o.patientId]));
  }

  /**
   * Slots that can be booked right now. The front desk also gets the slot that
   * has started but not ended (includeRunning), so a walk-in can go straight in.
   */
  async freeSlots(doctorId: number, date: string, forPatientId?: number, includeRunning = false): Promise<Slot[]> {
    const doctor = await this.getDoctor(doctorId);
    if (!doctor.active) return [];
    const [all, taken, held] = await Promise.all([
      this.allSlots(doctor, date),
      this.takenStarts(doctorId, date),
      this.heldStarts(doctorId, date),
    ]);
    const now = nowLocal();
    return all.filter((s) => {
      if ((includeRunning ? s.endAt : s.startAt) <= now) return false;
      if (taken.has(s.startAt)) return false;
      const holder = held.get(s.startAt);
      if (holder !== undefined && holder !== forPatientId) return false;
      return true;
    });
  }

  /** Throws a clear error if this slot can't be booked. Returns the slot's end time. */
  async assertBookable(doctor: Doctor, startAt: string, patientId: number, opts: { includeRunning?: boolean } = {}) {
    if (!doctor.active) throw new BadRequestException('This doctor is not taking bookings');
    const date = startAt.slice(0, 10);
    const slot = (await this.allSlots(doctor, date)).find((s) => s.startAt === startAt);
    if (!slot && (await this.isAway(doctor, date))) throw new BadRequestException('The doctor is away that day');
    if (!slot) throw new BadRequestException('That time is outside the doctor\'s working hours');
    if ((opts.includeRunning ? slot.endAt : startAt) <= nowLocal()) throw new BadRequestException('That time has already passed');
    const held = await this.heldStarts(doctor.id, date);
    const holder = held.get(startAt);
    if (holder !== undefined && holder !== patientId) {
      throw new ConflictException('That slot is being held for a patient on the waitlist');
    }
    return slot.endAt;
  }

  /** Number of free slots per day over a range, for date pickers. */
  async availability(doctorId: number, from: string, days: number, forPatientId?: number) {
    const out: { date: string; free: number; working: boolean; away: boolean }[] = [];
    const doctor = await this.getDoctor(doctorId);
    for (let i = 0; i < days; i++) {
      const date = addMinutes(`${from} 00:00:00`, i * 1440).slice(0, 10);
      const all = await this.allSlots(doctor, date);
      const free = all.length ? (await this.freeSlots(doctorId, date, forPatientId)).length : 0;
      out.push({ date, free, working: all.length > 0, away: !all.length && (await this.isAway(doctor, date)) });
    }
    return out;
  }

  async liveAppointmentsFor(doctorIds: number[], from: string, inclusive = false) {
    return this.appointments.find({
      where: { doctorId: In(doctorIds), slotLock: 1, startAt: inclusive ? MoreThanOrEqual(from) : MoreThan(from) },
      order: { startAt: 'ASC' },
    });
  }
}
