import { Controller, Get, Post } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../common/roles.js';
import { NotificationsService } from './notifications.service.js';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.notifications.listForUser(user.id);
  }

  @Post('mine/read')
  read(@CurrentUser() user: AuthUser) {
    return this.notifications.markRead(user.id);
  }

  @Roles('reception', 'owner')
  @Get('recent')
  recent() {
    return this.notifications.recent();
  }
}
