import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, IsNull, Repository } from 'typeorm';
import type { AppointmentSource, AuthUser, PayMethod } from '../common/roles.js';
import { addMinutes, ageFrom, minutesBetween, normDateTime, nowLocal, todayLocal } from '../common/time.js';
import { ScheduleService } from '../doctors/schedule.service.js';
import { Appointment, Doctor, FamilyMember, User, VisitNote, WaitlistEntry } from '../entities/index.js';
import { messages } from '../notifications/messages.js';
import { NotificationsService } from '../notifications/notifications.service.js';

function isDuplicate(e: unknown): boolean {
  const err = e as { code?: string; driverError?: { code?: string } };
  return err?.code === 'ER_DUP_ENTRY' || err?.driverError?.code === 'ER_DUP_ENTRY';
}

export interface BookInput {
  doctorId: number;
  startAt: string;
  patient: User;
  familyMember?: FamilyMember | null;
  source: AppointmentSource;
  bookedById: number;
  reason?: string | null;
  /** Patient bookings are limited to one live visit per doctor per day. Staff can skip this. */
  enforceDailyLimit?: boolean;
  /** Front desk only: the slot running right now is allowed. */
  includeRunning?: boolean;
  /** Front desk only: add the visit after the doctor's last one today, outside the normal slots. */
  extra?: boolean;
}

export type StatusChange = 'booked' | 'checked_in' | 'with_doctor' | 'completed' | 'no_show';

@Injectable()
export class AppointmentsService {
  constructor(
    @InjectRepository(Appointment) private readonly repo: Repository<Appointment>,
    @InjectRepository(VisitNote) private readonly notes: Repository<VisitNote>,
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
    const doctor = await this.schedule.getDoctor(input.doctorId);
    const familyMemberId = input.familyMember?.id ?? null;
    const startAt = input.extra ? await this.extraStart(doctor) : normDateTime(input.startAt);
    const endAt = input.extra
      ? addMinutes(startAt, doctor.slotMinutes)
      : await this.schedule.assertBookable(doctor, startAt, input.patient.id, { includeRunning: input.includeRunning });

    if (input.enforceDailyLimit) {
      const same = await m
        .getRepository(Appointment)
        .createQueryBuilder('a')
        .where('a.patientId = :p AND a.doctorId = :d AND a.slotLock = 1', { p: input.patient.id, d: doctor.id })
        .andWhere('a.startAt BETWEEN :f AND :t', { f: `${startAt.slice(0, 10)} 00:00:00`, t: `${startAt.slice(0, 10)} 23:59:59` })
        .andWhere(familyMemberId ? 'a.familyMemberId = :fm' : 'a.familyMemberId IS NULL', { fm: familyMemberId })
        .andWhere(rescheduledFromId ? 'a.id <> :old' : '1=1', { old: rescheduledFromId })
        .getCount();
      if (same > 0) throw new ConflictException(input.familyMember ? `${input.familyMember.name} already has a visit with this doctor that day` : 'You already have a visit with this doctor that day');
    }

    try {
      const saved = await m.getRepository(Appointment).save(
        m.getRepository(Appointment).create({
          doctorId: doctor.id,
          patientId: input.patient.id,
          familyMemberId,
          tokenNo: await this.nextToken(m, doctor, startAt),
          extra: !!input.extra,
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
        { patientId: input.patient.id, familyMemberId: familyMemberId ?? IsNull(), doctorId: doctor.id, date: startAt.slice(0, 10), status: In(['waiting']) },
        { status: 'removed', note: 'Booked a slot directly' },
      );
      return saved;
    } catch (e) {
      if (isDuplicate(e)) throw new ConflictException('Sorry, someone just took that slot. Please pick another.');
      throw e;
    }
  }

  /** First free moment after the doctor's last slot or last visit today. */
  private async extraStart(doctor: Doctor) {
    const today = todayLocal();
    const slots = await this.schedule.allSlots(doctor, today);
    if (!slots.length) throw new BadRequestException('The doctor is not in today');
    const last = await this.repo.findOne({ where: { doctorId: doctor.id, slotLock: 1 }, order: { startAt: 'DESC' } });
    const ends = [slots[slots.length - 1].endAt, nowLocal().slice(0, 17) + '00'];
    if (last && last.startAt.slice(0, 10) === today) ends.push(last.endAt);
    const start = ends.sort()[ends.length - 1];
    if (addMinutes(start, doctor.slotMinutes).slice(0, 10) !== today) throw new BadRequestException('There is no time left today');
    return start;
  }

  /** Slot position in the day. If that number is already used (hours changed, extra visit), the next one up. */
  private async nextToken(m: EntityManager, doctor: Doctor, startAt: string, exceptId = 0): Promise<number> {
    const date = startAt.slice(0, 10);
    const used = (
      await m
        .getRepository(Appointment)
        .createQueryBuilder('a')
        .select('a.tokenNo', 'tokenNo')
        .where('a.doctorId = :d AND a.slotLock = 1 AND a.tokenNo IS NOT NULL AND a.id <> :exceptId', { d: doctor.id, exceptId })
        .andWhere('a.startAt BETWEEN :f AND :t', { f: `${date} 00:00:00`, t: `${date} 23:59:59` })
        .getRawMany<{ tokenNo: number }>()
    ).map((x) => Number(x.tokenNo));
    const slots = await this.schedule.allSlots(doctor, date);
    const index = slots.findIndex((s) => s.startAt === startAt) + 1;
    return index && !used.includes(index) ? index : Math.max(slots.length, ...used) + 1;
  }

  async book(input: BookInput) {
    const saved = await this.dataSource.transaction((m) => this.insert(m, input));
    const appt = await this.findOne(saved.id);
    await this.notifications.notify(
      appt.patient,
      'confirmation',
      messages.booked(appt),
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
    const done = await this.repo.update(
      { id, status: 'booked' },
      { status: 'cancelled', slotLock: null, cancelledAt: nowLocal(), cancelledBy: byPatient ? 'patient' : 'staff' },
    );
    if (!done.affected) throw new BadRequestException('This visit has just changed. Please refresh and try again.');
    await this.notifications.notify(
      appt.patient,
      'cancellation',
      byPatient ? messages.cancelledByPatient(appt) : messages.cancelledByClinic(appt),
      appt.id,
    );
    return this.findOne(id);
  }

  /** The doctor is away: cancels a booked visit and tells the patient. The slot is gone, so nobody else is offered it. */
  async cancelForTimeOff(appt: Appointment) {
    const done = await this.repo.update({ id: appt.id, status: 'booked' }, { status: 'cancelled', slotLock: null, cancelledAt: nowLocal(), cancelledBy: 'staff' });
    if (!done.affected) return false;
    await this.notifications.notify(
      appt.patient,
      'cancellation',
      messages.doctorAway(appt),
      appt.id,
    );
    return true;
  }

  async reschedule(id: number, newStart: string, user: AuthUser) {
    const old = await this.findOne(id);
    if (!this.canManage(user, old) || user.role === 'doctor') throw new ForbiddenException('You cannot change this visit');
    if (old.status !== 'booked') throw new BadRequestException('Only a booked visit can be moved');
    const startAt = normDateTime(newStart);
    if (startAt === old.startAt) throw new BadRequestException('Pick a different time');

    const created = await this.dataSource.transaction(async (m) => {
      // Free the old slot first so a move within the same day isn't blocked by the daily limit.
      const freed = await m.update(Appointment, { id, status: 'booked' }, { status: 'cancelled', slotLock: null, cancelledAt: nowLocal(), cancelledBy: user.role === 'patient' ? 'patient' : 'staff' });
      if (!freed.affected) throw new ConflictException('This visit has just changed. Please refresh and try again.');
      return this.insert(
        m,
        {
          doctorId: old.doctorId,
          startAt,
          patient: old.patient,
          familyMember: old.familyMember,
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
      messages.moved(appt, old.startAt),
      appt.id,
    );
    return { appointment: appt, freed: { doctorId: old.doctorId, startAt: old.startAt } };
  }

  /**
   * Moves a visit along: booked → checked_in → with_doctor → completed.
   * Also used to step back when someone taps the wrong button.
   */
  async setStatus(id: number, status: StatusChange, user: AuthUser) {
    const appt = await this.findOne(id);
    if (user.role === 'patient' || !this.canManage(user, appt)) throw new ForbiddenException('You cannot change this visit');
    if (appt.status === 'cancelled') throw new BadRequestException('This visit was cancelled');
    const today = todayLocal();
    const day = appt.startAt.slice(0, 10);
    if (status !== 'booked' && day > today) throw new BadRequestException('This visit is on a later day');
    if ((status === 'checked_in' || status === 'with_doctor') && day < today) throw new BadRequestException('This visit was on an earlier day');
    if (status === 'with_doctor') return this.start(appt.doctorId, id);

    const now = nowLocal();
    const set: Partial<Appointment> = { status };
    if (status === 'booked') Object.assign(set, { checkedInAt: null, startedAt: null, completedAt: null });
    if (status === 'checked_in') Object.assign(set, { checkedInAt: appt.checkedInAt ?? now, startedAt: null, completedAt: null });
    if (status === 'completed') Object.assign(set, { completedAt: now });
    if (status === 'no_show') Object.assign(set, { checkedInAt: null, startedAt: null, completedAt: null });
    if (status === 'checked_in' && !appt.tokenNo) {
      set.tokenNo = await this.nextToken(this.dataSource.manager, await this.schedule.getDoctor(appt.doctorId), appt.startAt, appt.id);
    }
    await this.repo.update({ id }, set);
    return this.findOne(id);
  }

  /**
   * Brings a patient in to the doctor: the given visit, or the next one waiting.
   * The doctor's row is locked so two taps can never bring in two patients.
   */
  async start(doctorId: number, appointmentId?: number) {
    const today = todayLocal();
    const id = await this.dataSource.transaction(async (m) => {
      await m.getRepository(Doctor).createQueryBuilder('d').setLock('pessimistic_write').where('d.id = :doctorId', { doctorId }).getOne();
      const todays = await m
        .getRepository(Appointment)
        .createQueryBuilder('a')
        .where('a.doctorId = :doctorId', { doctorId })
        .andWhere('a.startAt BETWEEN :f AND :t', { f: `${today} 00:00:00`, t: `${today} 23:59:59` })
        .orderBy('a.startAt', 'ASC')
        .getMany();
      if (todays.some((a) => a.status === 'with_doctor' && a.id !== appointmentId)) {
        throw new ConflictException('Finish the current visit first');
      }
      const next = appointmentId
        ? todays.find((a) => a.id === appointmentId && ['booked', 'checked_in', 'completed'].includes(a.status))
        : todays.find((a) => a.status === 'checked_in');
      if (!next) throw new BadRequestException(appointmentId ? 'This visit cannot be started now' : 'Nobody is waiting right now');
      const now = nowLocal();
      await m.update(Appointment, { id: next.id }, { status: 'with_doctor', checkedInAt: next.checkedInAt ?? now, startedAt: now, completedAt: null });
      return next.id;
    });
    const appt = await this.findOne(id);
    await this.notifications.notify(
      appt.patient,
      'your_turn',
      messages.yourTurn(appt),
      appt.id,
    );
    return appt;
  }

  /** Records the fee, or clears it when amount is null. */
  async setPayment(id: number, amount: number | null, method: PayMethod | undefined) {
    const appt = await this.findOne(id);
    if (amount !== null && (appt.status === 'cancelled' || appt.status === 'no_show')) throw new BadRequestException('This visit did not take place');
    if (amount !== null && !method) throw new BadRequestException('Choose how the patient paid');
    await this.repo.update(
      { id },
      amount === null ? { paidPkr: null, payMethod: null, paidAt: null } : { paidPkr: amount, payMethod: method, paidAt: nowLocal() },
    );
    return this.findOne(id);
  }

  /** Sets "running late" for today and tells everyone still to be seen. */
  async setDelay(doctorId: number, minutes: number) {
    const doctor = await this.schedule.getDoctor(doctorId);
    const today = todayLocal();
    const before = doctor.delayDate === today ? doctor.delayMinutes : 0;
    await this.doctors.update({ id: doctorId }, { delayMinutes: minutes, delayDate: today });
    let told = 0;
    if (minutes > 0 && minutes !== before) {
      const now = nowLocal();
      // Everyone waiting here, and everyone still to come whose new time hasn't passed.
      const list = (await this.schedule.liveAppointmentsFor([doctorId], `${today} 00:00:00`, true)).filter(
        (x) => x.startAt.slice(0, 10) === today && (x.status === 'checked_in' || (x.status === 'booked' && addMinutes(x.startAt, minutes) > now)),
      );
      for (const a of list) {
        await this.notifications.notify(
          a.patient,
          'delay',
          a.status === 'checked_in' ? messages.lateWaiting(a, minutes) : messages.lateComing(a, minutes, addMinutes(a.startAt, minutes)),
          a.id,
        );
        told++;
      }
    }
    return { delayMinutes: minutes, patientsTold: told };
  }

  /** Coming up (including a visit happening today) and past. Findings are never sent to patients. */
  async mine(patientId: number) {
    const list = await this.repo.find({ where: { patientId }, order: { startAt: 'DESC' }, take: 100 });
    const notes = await this.notesFor(list);
    const today = todayLocal();
    const isLive = (a: Appointment) => ['booked', 'checked_in', 'with_doctor'].includes(a.status) && a.startAt.slice(0, 10) >= today;
    const out = (a: Appointment) => {
      const n = notes.get(a.id);
      return { ...view(a), advice: n?.advice ?? null, followUpDate: n?.followUpDate ?? null };
    };
    return { upcoming: list.filter(isLive).reverse().map(out), past: list.filter((a) => !isLive(a)).map(out) };
  }

  /** Where each of today's visits on this account stands in the queue. */
  async myQueue(patientId: number) {
    const today = todayLocal();
    const now = nowLocal();
    const mine = (await this.repo.find({ where: { patientId, status: In(['booked', 'checked_in', 'with_doctor']) }, order: { startAt: 'ASC' } })).filter(
      (a) => a.startAt.slice(0, 10) === today,
    );
    const out = [];
    for (const a of mine) {
      const all = await this.dayRows(today, a.doctorId);
      const current = all.find((x) => x.status === 'with_doctor');
      const ahead = all.filter((x) => x.status === 'checked_in' && x.startAt < a.startAt).length + (current && current.id !== a.id ? 1 : 0);
      const delay = a.doctor.delayDate === today ? a.doctor.delayMinutes : 0;
      const spent = current?.startedAt ? minutesBetween(current.startedAt, now) : 0;
      const wait = current ? Math.max(a.doctor.slotMinutes - spent, 3) + (ahead - 1) * a.doctor.slotMinutes : ahead * a.doctor.slotMinutes;
      out.push({
        appointment: view(a),
        nowToken: current?.tokenNo ?? null,
        ahead,
        delayMinutes: delay,
        expectedAt: a.status === 'with_doctor' ? null : [addMinutes(a.startAt, delay), addMinutes(now, wait)].sort()[1],
      });
    }
    return out;
  }

  /** For the waiting-room screen and the sign-in page. Token numbers only, never names. */
  async display() {
    const today = todayLocal();
    const now = nowLocal();
    const doctors = await this.doctors.find({ where: { active: true }, relations: { hours: true, timeOff: true }, order: { id: 'ASC' } });
    const rows = await this.dayRows(today);
    const out = [];
    for (const d of doctors) {
      const slots = await this.schedule.allSlots(d, today);
      const own = rows.filter((a) => a.doctorId === d.id);
      const waiting = own.filter((a) => a.status === 'checked_in');
      const current = own.find((a) => a.status === 'with_doctor');
      const sessions: { from: string; to: string }[] = [];
      for (const s of slots) {
        const last = sessions[sessions.length - 1];
        if (last && last.to === s.startAt) last.to = s.endAt;
        else sessions.push({ from: s.startAt, to: s.endAt });
      }
      const open = !!current || waiting.length > 0 || sessions.some((s) => s.from <= now && now < s.to);
      out.push({
        doctorId: d.id,
        name: d.user.name,
        specialty: d.specialty,
        room: d.room,
        state: !slots.length ? 'off' : open ? 'open' : sessions.some((s) => s.from > now) ? 'later' : 'done',
        opensAt: sessions.find((s) => s.from > now)?.from ?? null,
        nowToken: current?.tokenNo ?? null,
        nextTokens: waiting.slice(0, 4).map((a) => a.tokenNo),
        waiting: waiting.length,
        delayMinutes: d.delayDate === today ? d.delayMinutes : 0,
      });
    }
    return { now, doctors: out };
  }

  /** Notes for a set of visits, by appointment id. */
  async notesFor(list: { id: number }[]) {
    const rows = list.length ? await this.notes.find({ where: { appointmentId: In(list.map((a) => a.id)) } }) : [];
    return new Map(rows.map((n) => [n.appointmentId, n]));
  }

  /** The doctor's view of one visit: the visit, its note, and what happened before. */
  async visit(id: number, user: AuthUser) {
    const appt = await this.findOne(id);
    if (user.role !== 'doctor' || !this.canManage(user, appt)) throw new ForbiddenException('Only the visit\'s doctor can open it');
    const before = (
      await this.repo.find({
        where: { patientId: appt.patientId, familyMemberId: appt.familyMemberId ?? IsNull(), status: In(['completed', 'no_show']) },
        order: { startAt: 'DESC' },
        take: 30,
      })
    ).filter((a) => a.id !== id && a.startAt < appt.startAt);
    const notes = await this.notesFor([appt, ...before]);
    return {
      appointment: view(appt),
      note: noteView(notes.get(id)),
      history: before.map((a) => ({ ...view(a), note: noteView(notes.get(a.id)) })),
    };
  }

  /** Everyone this doctor has seen or will see, most recent first. */
  async doctorPatients(doctorId: number, q: string) {
    const term = `%${q.replace(/[%_]/g, '')}%`;
    const rows = await this.repo
      .createQueryBuilder('a')
      .innerJoin('a.patient', 'p')
      .leftJoin('a.familyMember', 'm')
      .select('a.patientId', 'patientId')
      .addSelect('a.familyMemberId', 'familyMemberId')
      .addSelect('MAX(COALESCE(m.name, p.name))', 'name')
      .addSelect('MAX(p.phone)', 'phone')
      .addSelect('MAX(CASE WHEN m.id IS NULL THEN p.birthYear ELSE m.birthYear END)', 'birthYear')
      .addSelect('MAX(CASE WHEN m.id IS NULL THEN p.gender ELSE m.gender END)', 'gender')
      .addSelect("SUM(a.status = 'completed')", 'seen')
      .addSelect("MAX(CASE WHEN a.status = 'completed' THEN a.startAt END)", 'lastSeen')
      .addSelect("MIN(CASE WHEN a.status = 'booked' AND a.startAt > :now THEN a.startAt END)", 'nextVisit')
      .where("a.doctorId = :doctorId AND a.status <> 'cancelled'", { doctorId, now: nowLocal() })
      .andWhere(q ? '(COALESCE(m.name, p.name) LIKE :term OR p.name LIKE :term OR p.phone LIKE :term)' : '1=1', { term })
      .groupBy('a.patientId')
      .addGroupBy('a.familyMemberId')
      .orderBy('lastSeen', 'DESC')
      .limit(60)
      .getRawMany();
    return rows.map((r) => ({
      patientId: Number(r.patientId),
      familyMemberId: r.familyMemberId === null ? null : Number(r.familyMemberId),
      name: r.name,
      phone: r.phone,
      age: ageFrom(r.birthYear === null ? null : Number(r.birthYear)),
      gender: r.gender,
      seen: Number(r.seen),
      lastSeen: r.lastSeen ? String(r.lastSeen) : null,
      nextVisit: r.nextVisit ? String(r.nextVisit) : null,
    }));
  }

  /** One patient's full history for a doctor who treats them: every doctor's visits and notes at this clinic. */
  async patientHistory(doctorId: number, patientId: number, familyMemberId: number | null) {
    const list = await this.repo.find({ where: { patientId, familyMemberId: familyMemberId ?? IsNull() }, order: { startAt: 'DESC' }, take: 200 });
    if (!list.some((a) => a.doctorId === doctorId && a.status !== 'cancelled')) throw new ForbiddenException('You can only open patients you treat');
    const notes = await this.notesFor(list);
    return list.filter((a) => a.status !== 'cancelled').map((a) => ({ ...view(a), note: noteView(notes.get(a.id)) }));
  }

  /** Saves the doctor's note. With finish, the visit is also marked as done. */
  async saveNote(id: number, input: { findings?: string; advice?: string; followUpDate?: string | null; finish?: boolean }, user: AuthUser) {
    const appt = await this.findOne(id);
    if (user.role !== 'doctor' || !this.canManage(user, appt)) throw new ForbiddenException('Only the visit\'s doctor can write its note');
    if (appt.status === 'cancelled' || appt.status === 'no_show') throw new BadRequestException('This visit did not take place');
    if (appt.startAt.slice(0, 10) > todayLocal()) throw new BadRequestException('This visit is on a later day');
    if (input.followUpDate && input.followUpDate <= appt.startAt.slice(0, 10)) throw new BadRequestException('The follow-up must be after this visit');
    const old = await this.notes.findOneBy({ appointmentId: id });
    const wasDone = appt.status === 'completed';
    const clean = (t?: string) => t?.trim() || null;
    const next = { appointmentId: id, findings: clean(input.findings), advice: clean(input.advice), followUpDate: input.followUpDate || null };
    if (old || next.findings || next.advice || next.followUpDate) await this.notes.save(this.notes.create({ ...old, ...next }));
    if (input.finish && appt.status !== 'completed') await this.setStatus(id, 'completed', user);
    // While the visit is going on the note saves as the doctor types, so the patient only hears about it at the end.
    const changed = next.advice !== (old?.advice ?? null) || next.followUpDate !== (old?.followUpDate ?? null);
    if ((next.advice || next.followUpDate) && (wasDone ? changed : input.finish)) {
      await this.notifications.notify(
        appt.patient,
        'visit_summary',
        messages.adviceAdded(appt),
        id,
      );
    }
    return this.visit(id, user);
  }

  private dayRows(date: string, doctorId?: number) {
    const qb = this.repo
      .createQueryBuilder('a')
      .where('a.startAt BETWEEN :f AND :t', { f: `${date} 00:00:00`, t: `${date} 23:59:59` })
      .orderBy('a.startAt', 'ASC');
    if (doctorId) qb.andWhere('a.doctorId = :doctorId', { doctorId });
    return qb.getMany();
  }

  async day(date: string, doctorId?: number) {
    const qb = this.repo
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.patient', 'patient')
      .leftJoinAndSelect('a.familyMember', 'familyMember')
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

function noteView(n?: VisitNote) {
  return n ? { findings: n.findings, advice: n.advice, followUpDate: n.followUpDate } : null;
}

export function view(a: Appointment) {
  const person = a.familyMember ?? a.patient;
  return {
    id: a.id,
    startAt: a.startAt,
    endAt: a.endAt,
    status: a.status,
    source: a.source,
    reason: a.reason,
    tokenNo: a.tokenNo,
    extra: a.extra,
    checkedInAt: a.checkedInAt,
    startedAt: a.startedAt,
    completedAt: a.completedAt,
    paidPkr: a.paidPkr,
    payMethod: a.payMethod,
    rescheduledFromId: a.rescheduledFromId,
    cancelledBy: a.cancelledBy,
    doctor: { id: a.doctor.id, name: a.doctor.user?.name, specialty: a.doctor.specialty, room: a.doctor.room, feePkr: a.doctor.feePkr },
    // The person being seen. For a family visit, bookedBy is the account holder and phone is theirs.
    patient: {
      id: a.patient.id,
      name: person.name,
      phone: a.patient.phone,
      age: ageFrom(person.birthYear),
      gender: person.gender,
      familyMemberId: a.familyMemberId,
      relation: a.familyMember?.relation ?? null,
      bookedBy: a.familyMember ? a.patient.name : null,
    },
  };
}
