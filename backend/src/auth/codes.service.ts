import { BadRequestException, HttpException, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import { Repository } from 'typeorm';
import { addMinutes, nowLocal } from '../common/time.js';
import { PhoneCode } from '../entities/index.js';
import { NOTIFICATION_PROVIDER, type NotificationProvider } from '../notifications/provider.js';

const VALID_MINUTES = 15;
const MAX_TRIES = 5;

/**
 * One-time codes that prove someone holds a phone number.
 * Codes are stored hashed and are not kept in the message history.
 */
@Injectable()
export class CodesService {
  constructor(
    @InjectRepository(PhoneCode) private readonly codes: Repository<PhoneCode>,
    @Inject(NOTIFICATION_PROVIDER) private readonly provider: NotificationProvider,
  ) {}

  private async create(phone: string) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const now = nowLocal();
    const row = { phone, codeHash: await bcrypt.hash(code, 8), attempts: 0, sentAt: now, expiresAt: addMinutes(now, VALID_MINUTES) };
    await this.codes.upsert(row, ['phone']);
    return code;
  }

  /** Sends a code, at most once a minute per number. */
  async send(phone: string, clinic = process.env.CLINIC_NAME || 'the clinic') {
    const last = await this.codes.findOneBy({ phone });
    if (last && last.sentAt > addMinutes(nowLocal(), -1)) return;
    const code = await this.create(phone);
    try {
      await this.provider.send(phone, `${code} is your code for ${clinic}. It works for ${VALID_MINUTES} minutes. Never share it.`);
    } catch {
      await this.codes.delete({ phone });
      throw new HttpException("We couldn't send the code. Please try again or ask the front desk.", 503);
    }
  }

  /** For the front desk, after checking who is standing in front of them. */
  issue(phone: string) {
    return this.create(phone);
  }

  /** Throws unless the code is right. A code works once. */
  async use(phone: string, code: string) {
    const row = await this.codes.findOneBy({ phone });
    if (!row || row.expiresAt <= nowLocal()) throw new BadRequestException('That code has expired. Ask for a new one.');
    // Count the try first, so parallel guesses can't get past the limit.
    const counted = await this.codes
      .createQueryBuilder()
      .update()
      .set({ attempts: () => 'attempts + 1' })
      .where('id = :id AND attempts < :max', { id: row.id, max: MAX_TRIES })
      .execute();
    if (!counted.affected) throw new BadRequestException('Too many wrong tries. Ask for a new code.');
    if (!(await bcrypt.compare(code, row.codeHash))) throw new BadRequestException('That code is not right. Please check it.');
    const used = await this.codes.delete({ id: row.id, codeHash: row.codeHash });
    if (!used.affected) throw new BadRequestException('That code was already used. Ask for a new one.');
  }
}
