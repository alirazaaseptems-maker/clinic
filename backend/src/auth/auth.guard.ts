import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthUser, Role } from '../common/roles.js';
import { User } from '../entities/index.js';
import { IS_PUBLIC_KEY, ROLES_KEY } from './decorators.js';

/** Global guard: checks the token, that the account is still on, then the route's @Roles(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const req = context.switchToHttp().getRequest();
    const header: string | undefined = req.headers?.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) throw new UnauthorizedException('Please sign in');

    let payload: { sub: number; v?: number };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Your session has expired, please sign in again');
    }
    // Looked up every time, so switching off an account or changing a password takes effect at once.
    const account = await this.users.findOneBy({ id: payload.sub });
    if (!account?.active || account.tokenVersion !== (payload.v ?? 0)) {
      throw new UnauthorizedException('Your session has expired, please sign in again');
    }
    const user: AuthUser = { id: account.id, role: account.role, name: account.name, phone: account.phone };
    req.user = user;

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (roles && roles.length && !roles.includes(user.role)) {
      throw new ForbiddenException('You do not have access to this');
    }
    return true;
  }
}
