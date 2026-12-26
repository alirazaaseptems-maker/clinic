import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { nowLocal } from '../common/time.js';
import { Notification, User } from '../entities/index.js';
import type { NotificationKind } from '../entities/notification.entity.js';
import type { Message } from './messages.js';
import { NOTIFICATION_PROVIDER, type NotificationProvider } from './provider.js';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @Inject(NOTIFICATION_PROVIDER) private readonly provider: NotificationProvider,
    @InjectRepository(Notification) private readonly repo: Repository<Notification>,
  ) {}

  /** Sends a message and keeps a copy, so patients can also read it in the app. Never throws. */
  async notify(user: Pick<User, 'id' | 'phone' | 'lang'>, kind: NotificationKind, message: string | Message, appointmentId?: number) {
    const { en, ur } = typeof message === 'string' ? { en: message, ur: null } : message;
    let status: 'sent' | 'failed' = 'sent';
    let error: string | null = null;
    try {
      await this.provider.send(user.phone, user.lang === 'ur' && ur ? ur : en);
    } catch (e) {
      status = 'failed';
      error = String((e as Error)?.message ?? e).slice(0, 250);
      this.logger.warn(`Could not send ${kind} to ${user.phone}: ${error}`);
    }
    return this.repo.save(
      this.repo.create({
        userId: user.id,
        toPhone: user.phone,
        kind,
        channel: this.provider.channel,
        message: en,
        messageUr: ur,
        appointmentId: appointmentId ?? null,
        status,
        error,
        sentAtLocal: nowLocal(),
      }),
    );
  }

  listForUser(userId: number) {
    return this.repo.find({ where: { userId }, order: { id: 'DESC' }, take: 50 });
  }

  async markRead(userId: number) {
    await this.repo.update({ userId, read: false }, { read: true });
    return { ok: true };
  }

  /** For the front desk: what went out recently. */
  recent(limit = 100) {
    return this.repo.find({ order: { id: 'DESC' }, take: limit });
  }
}
