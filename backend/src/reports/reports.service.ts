import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { addDays, addMonths, humanDateTime, minutesBetween, nowLocal, todayLocal, weekday } from '../common/time.js';
import { ScheduleService } from '../doctors/schedule.service.js';
import { Appointment, Doctor, WaitlistEntry } from '../entities/index.js';

const LIVE = ['booked', 'checked_in', 'with_doctor', 'completed', 'no_show'];

export type StatsRange = '7d' | '30d' | '12m';

export interface DoctorDay {
  doctorId: number;
  doctorName: string;
  specialty: string;
  totalSlots: number;
  booked: number;
  cancelled: number;
  free: number;
  /** Free slots that can still be booked (for today, only the ones not yet passed). */
  freeTimes: string[];
  walkIns: number;
  phoneBookings: number;
  fromWaitlist: number;
  completed: number;
  noShows: number;
  waiting: number;
  fillRate: number;
  /** Fees collected, in rupees. */
  collected: number;
  /** Average minutes from check-in to going in, or null when nobody was timed. */
  avgWait: number | null;
  waitSamples: number;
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
    const doctors = await this.doctors.find({ relations: { hours: true, timeOff: true }, order: { id: 'ASC' } });
    const appts = await this.appointments
      .createQueryBuilder('a')
      .where('a.startAt BETWEEN :f AND :t', { f: `${date} 00:00:00`, t: `${date} 23:59:59` })
      .getMany();
    const waiting = await this.waitlist.find({ where: { date, status: In(['waiting', 'offered']) } });

    const now = nowLocal();
    const rows: DoctorDay[] = [];
    for (const d of doctors) {
      const mine = appts.filter((a) => a.doctorId === d.id);
      const slots = d.active ? await this.schedule.allSlots(d, date) : [];
      if (!slots.length && !mine.length) continue;
      const live = mine.filter((a) => LIVE.includes(a.status));
      const taken = new Set(live.map((a) => a.startAt));
      const freeSlots = slots.filter((s) => !taken.has(s.startAt));
      const waits = live.filter((a) => a.checkedInAt && a.startedAt).map((a) => Math.max(0, minutesBetween(a.checkedInAt!, a.startedAt!)));
      rows.push({
        doctorId: d.id,
        doctorName: d.user.name,
        specialty: d.specialty,
        totalSlots: slots.length,
        booked: live.length,
        cancelled: mine.filter((a) => a.status === 'cancelled').length,
        free: freeSlots.length,
        freeTimes: freeSlots.filter((s) => s.startAt > now).map((s) => s.startAt.slice(11, 16)),
        walkIns: live.filter((a) => a.source === 'walk_in').length,
        phoneBookings: live.filter((a) => a.source === 'phone').length,
        fromWaitlist: live.filter((a) => a.source === 'waitlist').length,
        completed: live.filter((a) => a.status === 'completed').length,
        noShows: live.filter((a) => a.status === 'no_show').length,
        waiting: waiting.filter((w) => w.doctorId === d.id).length,
        fillRate: slots.length ? Math.round((Math.min(live.length, slots.length) / slots.length) * 100) : 0,
        collected: live.reduce((n, a) => n + (a.paidPkr ?? 0), 0),
        avgWait: waits.length ? Math.round(waits.reduce((n, w) => n + w, 0) / waits.length) : null,
        waitSamples: waits.length,
      });
    }
    const sum = (k: keyof DoctorDay) => rows.reduce((n, r) => n + (r[k] as number), 0);
    const totalSlots = sum('totalSlots');
    const waitSamples = sum('waitSamples');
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
        collected: sum('collected'),
        avgWait: waitSamples ? Math.round(rows.reduce((n, r) => n + (r.avgWait ?? 0) * r.waitSamples, 0) / waitSamples) : null,
        waitSamples,
      },
    };
  }

  /** Day-by-day totals ending on `to`, oldest first. */
  async range(to: string, days: number) {
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = await this.daily(addDays(to, -i));
      out.push({ date: d.date, ...d.totals });
    }
    return out;
  }

  /**
   * One doctor's practice over the last 7 days, 30 days or 12 months:
   * how many patients, how many were new, and how that compares with the
   * same length of time before.
   */
  async doctorStats(doctorId: number, range: StatsRange) {
    const today = todayLocal();
    const months = range === '12m';
    const from = months ? `${addMonths(today, -11).slice(0, 7)}-01` : addDays(today, range === '7d' ? -6 : -29);
    const before = months ? addMonths(from, -12) : addDays(from, range === '7d' ? -7 : -30);
    const person = (r: { patientId: number; familyMemberId: number | null }) => `${r.patientId}/${r.familyMemberId ?? 0}`;

    const rows = await this.appointments
      .createQueryBuilder('a')
      .select(['a.id', 'a.patientId', 'a.familyMemberId', 'a.startAt', 'a.status', 'a.reason', 'a.checkedInAt', 'a.startedAt', 'a.completedAt'])
      .where('a.doctorId = :doctorId AND a.startAt BETWEEN :f AND :t', { doctorId, f: `${before} 00:00:00`, t: `${today} 23:59:59` })
      .getMany();
    const firsts = await this.appointments
      .createQueryBuilder('a')
      .select('a.patientId', 'patientId')
      .addSelect('a.familyMemberId', 'familyMemberId')
      .addSelect('MIN(a.startAt)', 'first')
      .where("a.doctorId = :doctorId AND a.status = 'completed'", { doctorId })
      .groupBy('a.patientId')
      .addGroupBy('a.familyMemberId')
      .getRawMany<{ patientId: number; familyMemberId: number | null; first: string }>();
    const oldest = await this.appointments.findOne({ where: { doctorId }, order: { startAt: 'ASC' }, select: { id: true, startAt: true }, loadEagerRelations: false });
    const firstSeen = new Map(firsts.map((f) => [person(f), String(f.first)]));

    const now = rows.filter((r) => r.startAt.slice(0, 10) >= from);
    const earlier = rows.filter((r) => r.startAt.slice(0, 10) < from);
    const seen = now.filter((r) => r.status === 'completed');
    const people = new Set(seen.map(person));
    const newPeople = [...people].filter((p) => (firstSeen.get(p) ?? '') >= `${from} 00:00:00`).length;
    const avg = (list: number[]) => (list.length ? Math.round(list.reduce((n, x) => n + x, 0) / list.length) : null);

    // One bar per day, or per month for the year.
    const buckets: { key: string; seen: number; missed: number }[] = [];
    for (let i = 0, k = from; k <= today; i++, k = months ? addMonths(from, i) : addDays(from, i)) {
      const key = months ? k.slice(0, 7) : k;
      const inside = now.filter((r) => r.startAt.startsWith(key));
      buckets.push({ key, seen: inside.filter((r) => r.status === 'completed').length, missed: inside.filter((r) => r.status === 'no_show').length });
    }

    const reasons = new Map<string, { label: string; count: number }>();
    for (const r of seen) {
      const label = r.reason?.trim();
      if (!label) continue;
      const k = label.toLowerCase();
      reasons.set(k, { label: reasons.get(k)?.label ?? label, count: (reasons.get(k)?.count ?? 0) + 1 });
    }
    const weekdays = Array.from({ length: 7 }, (_, d) => ({ weekday: d, seen: seen.filter((r) => weekday(r.startAt.slice(0, 10)) === d).length }));
    const top = [...weekdays].sort((a, b) => b.seen - a.seen)[0];

    return {
      range,
      from,
      to: today,
      seen: seen.length,
      // Null when the records don't cover the whole earlier period, so nothing misleading is compared.
      seenBefore: oldest && oldest.startAt.slice(0, 10) <= before ? earlier.filter((r) => r.status === 'completed').length : null,
      people: people.size,
      newPeople,
      returningPeople: people.size - newPeople,
      missed: now.filter((r) => r.status === 'no_show').length,
      avgVisit: avg(seen.filter((r) => r.startedAt && r.completedAt).map((r) => Math.max(0, minutesBetween(r.startedAt!, r.completedAt!)))),
      avgWait: avg(now.filter((r) => r.checkedInAt && r.startedAt).map((r) => Math.max(0, minutesBetween(r.checkedInAt!, r.startedAt!)))),
      busiestWeekday: top.seen ? top.weekday : null,
      reasons: [...reasons.values()].sort((a, b) => b.count - a.count).slice(0, 5),
      buckets,
    };
  }

  async doctorIdForUser(userId: number) {
    const d = await this.doctors.findOneBy({ userId });
    if (!d) throw new ForbiddenException('No doctor profile for this account');
    return d.id;
  }

  /** The text of the owner's morning message: today's plan plus yesterday's outcome. */
  async morningMessage(today: string) {
    const t = await this.daily(today);
    const y = await this.daily(addDays(today, -1));
    const lines = [
      `Good morning. ${humanDateTime(`${today} 00:00:00`).split(',')[0]}: ${t.totals.booked} booked, ${t.totals.free} free, ${t.totals.cancelled} cancelled so far (${t.totals.fillRate}% full).`,
      ...t.doctors.map((d) => `Dr ${d.doctorName}: ${d.booked} of ${d.totalSlots} booked, ${d.free} free${d.waiting ? `, ${d.waiting} waiting` : ''}.`),
      `Yesterday: ${y.totals.completed} seen, ${y.totals.noShows} no-shows, ${y.totals.cancelled} cancelled, ${y.totals.free} slots unused, Rs ${y.totals.collected.toLocaleString('en-US')} collected.`,
    ];
    return { text: lines.join('\n'), today: t, yesterday: y };
  }
}
