import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { AuthUser } from '../common/roles.js';
import { nowLocal, normTime, todayLocal } from '../common/time.js';
import { Appointment, Doctor, WorkingHours } from '../entities/index.js';
import { SetHoursDto } from './dto.js';
import { ScheduleService } from './schedule.service.js';

@Injectable()
export class DoctorsService {
  constructor(
    @InjectRepository(Doctor) private readonly doctors: Repository<Doctor>,
    private readonly schedule: ScheduleService,
    private readonly dataSource: DataSource,
  ) {}

  async list(includeInactive = false) {
    const doctors = await this.doctors.find({
      where: includeInactive ? {} : { active: true },
      relations: { hours: true },
      order: { id: 'ASC' },
    });
    return doctors.map((d) => this.view(d));
  }

  async get(id: number) {
    return this.view(await this.schedule.getDoctor(id));
  }

  view(d: Doctor) {
    const hours = [...(d.hours ?? [])]
      .sort((a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime))
      .map((h) => ({ weekday: h.weekday, startTime: h.startTime.slice(0, 5), endTime: h.endTime.slice(0, 5) }));
    return {
      id: d.id,
      name: d.user?.name,
      specialty: d.specialty,
      slotMinutes: d.slotMinutes,
      room: d.room,
      feePkr: d.feePkr,
      active: d.active,
      delayMinutes: d.delayDate === todayLocal() ? d.delayMinutes : 0,
      workingDays: [...new Set(hours.map((h) => h.weekday))],
      hours,
    };
  }

  /**
   * Replaces a doctor's weekly hours. Bookings already made stay as they are;
   * any that now fall outside the new hours are returned so the front desk can
   * call those patients.
   */
  async setHours(doctorId: number, dto: SetHoursDto, user: AuthUser) {
    const doctor = await this.schedule.getDoctor(doctorId);
    if (user.role === 'doctor' && doctor.userId !== user.id) {
      throw new ForbiddenException('You can only change your own hours');
    }
    for (const h of dto.hours) {
      if (normTime(h.endTime) <= normTime(h.startTime)) {
        throw new BadRequestException('Each session must end after it starts');
      }
    }
    const byDay = new Map<number, { s: string; e: string }[]>();
    for (const h of dto.hours) {
      const list = byDay.get(h.weekday) ?? [];
      for (const o of list) {
        if (normTime(h.startTime) < o.e && o.s < normTime(h.endTime)) {
          throw new BadRequestException('Two sessions on the same day overlap');
        }
      }
      list.push({ s: normTime(h.startTime), e: normTime(h.endTime) });
      byDay.set(h.weekday, list);
    }

    await this.dataSource.transaction(async (m) => {
      await m.delete(WorkingHours, { doctorId });
      if (dto.hours.length) {
        await m.insert(
          WorkingHours,
          dto.hours.map((h) => ({ doctorId, weekday: h.weekday, startTime: normTime(h.startTime), endTime: normTime(h.endTime) })),
        );
      }
      if (dto.slotMinutes) await m.update(Doctor, { id: doctorId }, { slotMinutes: dto.slotMinutes });
    });

    const updated = await this.schedule.getDoctor(doctorId);
    const upcoming = await this.schedule.liveAppointmentsFor([doctorId], nowLocal());
    const outside: { id: number; startAt: string; patientName: string; patientPhone: string }[] = [];
    const cache = new Map<string, string[]>();
    for (const a of upcoming) {
      const date = a.startAt.slice(0, 10);
      if (!cache.has(date)) cache.set(date, (await this.schedule.allSlots(updated, date)).map((s) => s.startAt));
      const index = cache.get(date)!.indexOf(a.startAt);
      // Token numbers follow slot order, so later days are renumbered. Today's stay as patients know them.
      if (date > todayLocal()) {
        await this.dataSource.manager.update(Appointment, { id: a.id }, { tokenNo: index >= 0 ? index + 1 : null });
      }
      if (index < 0 && !a.extra) {
        outside.push({ id: a.id, startAt: a.startAt, patientName: a.familyMember?.name ?? a.patient.name, patientPhone: a.patient.phone });
      }
    }
    return { doctor: this.view(updated), bookingsOutsideNewHours: outside };
  }
}
