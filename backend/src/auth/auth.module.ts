import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Doctor, PhoneCode, User } from '../entities/index.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { CodesService } from './codes.service.js';
import { RecoveryController } from './recovery.controller.js';

const PLACEHOLDER_SECRETS = ['', 'change-me-to-a-long-random-string', 'change-me-in-env'];

/** The sample secret is public on GitHub, so it must never sign real sessions. */
function jwtSecret(config: ConfigService) {
  const secret = config.get<string>('JWT_SECRET') || '';
  if (PLACEHOLDER_SECRETS.includes(secret) && process.env.NODE_ENV === 'production') {
    throw new Error('Set JWT_SECRET in backend/.env to a long random string before running in production.');
  }
  return secret || 'change-me-in-env';
}

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Doctor, PhoneCode]),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: jwtSecret(config),
        signOptions: { expiresIn: '30d' },
      }),
    }),
  ],
  controllers: [AuthController, RecoveryController],
  providers: [AuthService, CodesService, { provide: APP_GUARD, useClass: AuthGuard }],
  exports: [AuthService],
})
export class AuthModule {}
