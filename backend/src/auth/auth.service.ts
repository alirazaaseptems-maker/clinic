import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { Doctor, User } from '../entities/index.js';
import { normalisePhone } from '../common/phone.js';
import { LoginDto, RegisterDto } from './dto.js';

export { normalisePhone } from '../common/phone.js';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Doctor) private readonly doctors: Repository<Doctor>,
    private readonly jwt: JwtService,
  ) {}

  /**
   * Patients sign up with their phone. If reception already added them as a
   * walk-in (no password yet), signing up claims that same record, so their
   * history stays together.
   */
  async register(dto: RegisterDto) {
    const phone = normalisePhone(dto.phone);
    const existing = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.phone = :phone', { phone })
      .getOne();
    const passwordHash = await bcrypt.hash(dto.password, 10);
    if (existing) {
      if (existing.passwordHash || existing.role !== 'patient') {
        throw new ConflictException('This phone number already has an account. Please sign in.');
      }
      existing.passwordHash = passwordHash;
      existing.name = dto.name;
      existing.email = dto.email ?? existing.email;
      await this.users.save(existing);
      return this.session(existing);
    }
    const user = await this.users.save(
      this.users.create({ name: dto.name, phone, email: dto.email ?? null, passwordHash, role: 'patient' }),
    );
    return this.session(user);
  }

  async login(dto: LoginDto) {
    const phone = normalisePhone(dto.phone);
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.phone = :phone', { phone })
      .getOne();
    if (!user || !user.passwordHash || !user.active || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Phone number or password is wrong');
    }
    return this.session(user);
  }

  async me(userId: number) {
    const user = await this.users.findOneByOrFail({ id: userId });
    const doctor = user.role === 'doctor' ? await this.doctors.findOneBy({ userId }) : null;
    return { ...this.publicUser(user), doctorId: doctor?.id ?? null };
  }

  private async session(user: User) {
    const token = await this.jwt.signAsync({ sub: user.id, role: user.role, name: user.name, phone: user.phone });
    const doctor = user.role === 'doctor' ? await this.doctors.findOneBy({ userId: user.id }) : null;
    return { token, user: { ...this.publicUser(user), doctorId: doctor?.id ?? null } };
  }

  publicUser(user: User) {
    return { id: user.id, name: user.name, phone: user.phone, email: user.email, role: user.role };
  }
}
