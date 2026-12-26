import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, IsNull, Repository } from 'typeorm';
import { addMinutes, humanDateTime, humanTime, nowLocal, todayLocal } from '../common/time.js';
import { Appointment, Notification, User } from '../entities/index.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { ReportsService } from '../reports/reports.service.js';
import { WaitlistService } from '../waitlist/waitlist.service.js';

/**
 * One tick a minute does all the timed work:
 * - waitlist offers that ran out move to the next patient,
 * - reminders go out 24 hours and 1 hour before each visit,
 * - the owner's morning report goes out once a day at REPORT_TIME.
 */
@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);
  private running = false;

  constructor(
    private readonly config: ConfigService,
    private readonly waitlist: WaitlistService,
    private readonly notifications: NotificationsService,
    private readonly reports: ReportsService,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    @InjectRepository(Notification) private readonly sent: Repository<Notification>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  @Interval(60_000)
  async tick() {
    if (this.config.get('JOBS_ENABLED') === 'false' || this.running) return;
    this.running = true;
    try {
      await this.runAll();
    } catch (e) {
      this.logger.error(`Job tick failed: ${(e as Error).message}`);
    } finally {
      this.running = false;
    }
  }

  async runAll() {
    const waitlist = await this.waitlist.expireOffers();
    const reminders = await this.sendReminders();
    const report = await this.sendMorningReport();
    return { waitlist, reminders, report };
  }

  async sendReminders() {
    const now = nowLocal();
    let day = 0;
    let hour = 0;

    // 24-hour reminder, skipped for visits booked less than a day ahead (the confirmation covers those).
    const dayAhead = await this.appointments.find({
      where: { status: 'booked', reminder24hSentAt: IsNull(), startAt: Between(addMinutes(now, 61), addMinutes(now, 24 * 60)) },
    });
    for (const a of dayAhead) {
      if (a.bookedAtLocal > addMinutes(a.startAt, -24 * 60)) {
        await this.appointments.update({ id: a.id }, { reminder24hSentAt: now });
        continue;
      }
      await this.notifications.notify(
        a.patient,
        'reminder_24h',
        `Reminder: your visit with Dr ${a.doctor.user.name} is on ${humanDateTime(a.startAt)}. Can't make it? Cancel in the app so someone else can have the slot.`,
        a.id,
      );
      await this.appointments.update({ id: a.id }, { reminder24hSentAt: now });
      day++;
    }

    // 1-hour reminder, skipped for visits booked less than an hour ahead.
    const hourAhead = await this.appointments.find({
      where: { status: 'booked', reminder1hSentAt: IsNull(), startAt: Between(now, addMinutes(now, 60)) },
    });
    for (const a of hourAhead) {
      if (a.bookedAtLocal > addMinutes(a.startAt, -60)) {
        await this.appointments.update({ id: a.id }, { reminder1hSentAt: now });
        continue;
      }
      await this.notifications.notify(
        a.patient,
        'reminder_1h',
        `See you soon: Dr ${a.doctor.user.name} at ${humanTime(a.startAt)}${a.doctor.room ? `, ${a.doctor.room}` : ''}. Ref #${a.id}.`,
        a.id,
      );
      await this.appointments.update({ id: a.id }, { reminder1hSentAt: now });
      hour++;
    }
    return { day, hour };
  }

  /** Sends once a day, at or after REPORT_TIME, to every owner account. */
  async sendMorningReport(force = false) {
    const today = todayLocal();
    const at = (this.config.get<string>('REPORT_TIME') || '08:00').slice(0, 5);
    if (!force && nowLocal().slice(11, 16) < at) return { sent: 0 };
    const already = await this.sent.count({ where: { kind: 'daily_report', sentAtLocal: Between(`${today} 00:00:00`, `${today} 23:59:59`) } });
    if (already && !force) return { sent: 0 };
    const owners = await this.users.find({ where: { role: 'owner', active: true } });
    const { text } = await this.reports.morningMessage(today);
    for (const o of owners) await this.notifications.notify(o, 'daily_report', text);
    return { sent: owners.length };
  }
}
