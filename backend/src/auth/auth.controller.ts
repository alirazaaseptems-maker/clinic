import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import type { AuthUser } from '../common/roles.js';
import { AuthService } from './auth.service.js';
import { CurrentUser, Public } from './decorators.js';
import { ChangePasswordDto, ForgotDto, LoginDto, ProfileDto, RegisterDto, ResetDto } from './dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  /** Always answers the same way, so it can't be used to find out who has an account. */
  @Public()
  @Post('forgot')
  @HttpCode(200)
  forgot(@Body() dto: ForgotDto) {
    return this.auth.forgot(dto.phone);
  }

  @Public()
  @Post('reset')
  @HttpCode(200)
  reset(@Body() dto: ResetDto) {
    return this.auth.reset(dto);
  }

  @Post('password')
  @HttpCode(200)
  changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(user.id, dto);
  }

  @Patch('me')
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: ProfileDto) {
    return this.auth.updateProfile(user.id, dto);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }
}
