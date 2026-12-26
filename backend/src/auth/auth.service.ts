import { BadRequestException, ConflictException, HttpException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { Doctor, User } from '../entities/index.js';
import { normalisePhone } from '../common/phone.js';
import { CodesService } from './codes.service.js';
import type { ChangePasswordDto, LoginDto, ProfileDto, RegisterDto, ResetDto } from './dto.js';

const MAX_FAILS = 8;
const FAIL_WINDOW_MS = 15 * 60_000;

export { normalisePhone } from '../common/phone.js';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Doctor) private readonly doctors: Repository<Doctor>,
    private readonly jwt: JwtService,
    private readonly codes: CodesService,
  ) {}

  /** Wrong passwords per phone number, to slow down guessing. Kept in memory: one API process. */
  private readonly fails = new Map<string, { count: number; since: number }>();

  /**
   * Patients sign up with their phone. If reception already added them as a
   * walk-in (no password yet), signing up claims that same record, so their
   * history stays together. That needs a code sent to the phone first, otherwise
   * anyone who knows the number could open the record.
   */
  async register(dto: RegisterDto) {
    const phone = normalisePhone(dto.phone);
    const existing = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.phone = :phone', { phone })
      .getOne();
    if (existing) {
      if (existing.passwordHash || existing.role !== 'patient') {
        throw new ConflictException('This phone number already has an account. Please sign in.');
      }
      if (!dto.code) {
        await this.codes.send(phone);
        throw new HttpException({ statusCode: 409, needsCode: true, message: 'The clinic already has a record for this number. Enter the code we sent to it.' }, 409);
      }
      await this.codes.use(phone, dto.code);
      existing.passwordHash = await bcrypt.hash(dto.password, 10);
      existing.name = dto.name;
      existing.lang = dto.lang ?? existing.lang;
      existing.email = dto.email ?? existing.email;
      await this.users.save(existing);
      return this.session(existing);
    }
    const user = await this.users.save(
      this.users.create({ name: dto.name, phone, email: dto.email ?? null, passwordHash: await bcrypt.hash(dto.password, 10), role: 'patient', lang: dto.lang ?? 'en' }),
    );
    return this.session(user);
  }

  async login(dto: LoginDto) {
    const phone = normalisePhone(dto.phone);
    const seen = this.fails.get(phone);
    if (seen && Date.now() - seen.since > FAIL_WINDOW_MS) this.fails.delete(phone);
    else if (seen && seen.count >= MAX_FAILS) throw new HttpException('Too many wrong tries. Wait 15 minutes, or reset your password.', 429);
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.phone = :phone', { phone })
      .getOne();
    if (!user || !user.passwordHash || !user.active || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      const f = this.fails.get(phone);
      this.fails.set(phone, { count: (f?.count ?? 0) + 1, since: f?.since ?? Date.now() });
      throw new UnauthorizedException('Phone number or password is wrong');
    }
    this.fails.delete(phone);
    return this.session(user);
  }

  async forgot(rawPhone: string) {
    const phone = normalisePhone(rawPhone);
    const user = await this.users.findOneBy({ phone, active: true });
    if (user) await this.codes.send(phone);
    return { ok: true };
  }

  async reset(dto: ResetDto) {
    const phone = normalisePhone(dto.phone);
    await this.codes.use(phone, dto.code);
    const user = await this.users.findOneBy({ phone, active: true });
    if (!user) throw new BadRequestException('That code has expired. Ask for a new one.');
    this.fails.delete(phone);
    return this.session(await this.setPassword(user, dto.password));
  }

  async changePassword(userId: number, dto: ChangePasswordDto) {
    const user = await this.users.createQueryBuilder('u').addSelect('u.passwordHash').where('u.id = :userId', { userId }).getOneOrFail();
    if (!user.passwordHash || !(await bcrypt.compare(dto.current, user.passwordHash))) throw new BadRequestException('Your current password is not right');
    return this.session(await this.setPassword(user, dto.next));
  }

  /** Saves a new password and signs out every older session. */
  async setPassword(user: User, password: string) {
    const tokenVersion = user.tokenVersion + 1;
    await this.users.update({ id: user.id }, { passwordHash: await bcrypt.hash(password, 10), tokenVersion });
    user.tokenVersion = tokenVersion;
    return user;
  }

  async updateProfile(userId: number, dto: ProfileDto) {
    const set = { ...(dto.name ? { name: dto.name.trim() } : {}), ...(dto.birthYear !== undefined ? { birthYear: dto.birthYear } : {}), ...(dto.gender !== undefined ? { gender: dto.gender } : {}), ...(dto.lang ? { lang: dto.lang } : {}) };
    if (Object.keys(set).length) await this.users.update({ id: userId }, set);
    return this.me(userId);
  }

  async me(userId: number) {
    const user = await this.users.findOneByOrFail({ id: userId });
    const doctor = user.role === 'doctor' ? await this.doctors.findOneBy({ userId }) : null;
    return { ...this.publicUser(user), doctorId: doctor?.id ?? null };
  }

  private async session(user: User) {
    const token = await this.jwt.signAsync({ sub: user.id, v: user.tokenVersion });
    const doctor = user.role === 'doctor' ? await this.doctors.findOneBy({ userId: user.id }) : null;
    return { token, user: { ...this.publicUser(user), doctorId: doctor?.id ?? null } };
  }

  publicUser(user: User) {
    return { id: user.id, name: user.name, phone: user.phone, email: user.email, role: user.role, birthYear: user.birthYear, gender: user.gender, lang: user.lang };
  }
}
