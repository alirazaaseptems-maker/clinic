import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { addDays, humanDateTime } from '../common/time.js';
import { ScheduleService } from '../doctors/schedule.service.js';
import { Appointment, Doctor, WaitlistEntry } from '../entities/index.js';

const LIVE = ['booked', 'checked_in', 'completed', 'no_show'];

export interface DoctorDay {
  doctorId: number;
  doctorName: string;
  specialty: string;
  totalSlots: number;
  booked: number;
  cancelled: number;
  free: number;
  freeTimes: string[];
  walkIns: number;
  phoneBookings: number;
  fromWaitlist: number;
  completed: number;
  noShows: number;
  waiting: number;
  fillRate: number;
}

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Doctor) private readonly doctors: Repository<Doctor>,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    @InjectRepository(WaitlistEntry) private readonly waitlist: Repository<WaitlistEntry>,
    private readonly schedule: ScheduleService,
  ) {}

  /** Booked, cancelled and free slots for one day, per doctor and in total. */
  async daily(date: string) {
    const doctors = await this.doctors.find({ relations: { hours: true }, order: { id: 'ASC' } });
    const appts = await this.appointments
      .createQueryBuilder('a')
      .where('a.startAt BETWEEN :f AND :t', { f: `${date} 00:00:00`, t: `${date} 23:59:59` })
      .getMany();
    const waiting = await this.waitlist.find({ where: { date, status: In(['waiting', 'offered']) } });

    const rows: DoctorDay[] = [];
    for (const d of doctors) {
      const mine = appts.filter((a) => a.doctorId === d.id);
      const slots = d.active ? await this.schedule.allSlots(d, date) : [];
      if (!slots.length && !mine.length) continue;
      const live = mine.filter((a) => LIVE.includes(a.status));
      const taken = new Set(live.map((a) => a.startAt));
      const freeSlots = slots.filter((s) => !taken.has(s.startAt));
      rows.push({
        doctorId: d.id,
        doctorName: d.user.name,
        specialty: d.specialty,
        totalSlots: slots.length,
        booked: live.length,
        cancelled: mine.filter((a) => a.status === 'cancelled').length,
        free: freeSlots.length,
        freeTimes: freeSlots.map((s) => s.startAt.slice(11, 16)),
        walkIns: live.filter((a) => a.source === 'walk_in').length,
        phoneBookings: live.filter((a) => a.source === 'phone').length,
        fromWaitlist: live.filter((a) => a.source === 'waitlist').length,
        completed: live.filter((a) => a.status === 'completed').length,
        noShows: live.filter((a) => a.status === 'no_show').length,
        waiting: waiting.filter((w) => w.doctorId === d.id).length,
        fillRate: slots.length ? Math.round((Math.min(live.length, slots.length) / slots.length) * 100) : 0,
      });
    }
    const sum = (k: keyof DoctorDay) => rows.reduce((n, r) => n + (r[k] as number), 0);
    const totalSlots = sum('totalSlots');
    return {
      date,
      doctors: rows,
      totals: {
        totalSlots,
        booked: sum('booked'),
        cancelled: sum('cancelled'),
        free: sum('free'),
        walkIns: sum('walkIns'),
        phoneBookings: sum('phoneBookings'),
        fromWaitlist: sum('fromWaitlist'),
        completed: sum('completed'),
        noShows: sum('noShows'),
        waiting: sum('waiting'),
        fillRate: totalSlots ? Math.round((Math.min(sum('booked'), totalSlots) / totalSlots) * 100) : 0,
      },
    };
  }

  /** The text of the owner's morning message: today's plan plus yesterday's outcome. */
  async morningMessage(today: string) {
    const t = await this.daily(today);
    const y = await this.daily(addDays(today, -1));
    const lines = [
      `Good morning. ${humanDateTime(`${today} 00:00:00`).split(',')[0]}: ${t.totals.booked} booked, ${t.totals.free} free, ${t.totals.cancelled} cancelled so far (${t.totals.fillRate}% full).`,
      ...t.doctors.map((d) => `Dr ${d.doctorName}: ${d.booked} of ${d.totalSlots} booked, ${d.free} free${d.waiting ? `, ${d.waiting} waiting` : ''}.`),
      `Yesterday: ${y.totals.completed} seen, ${y.totals.noShows} no-shows, ${y.totals.cancelled} cancelled, ${y.totals.free} slots unused.`,
    ];
    return { text: lines.join('\n'), today: t, yesterday: y };
  }
}
