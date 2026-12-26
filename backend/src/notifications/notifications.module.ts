import { Global, Logger, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Notification } from '../entities/index.js';
import { ConsoleNotificationProvider } from './console.provider.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { NOTIFICATION_PROVIDER, NotificationProvider } from './provider.js';

function createProvider(): NotificationProvider {
  const name = (process.env.NOTIFY_PROVIDER || 'console').toLowerCase();
  switch (name) {
    // case 'sms': return new SmsNotificationProvider(...);
    // case 'whatsapp': return new WhatsAppNotificationProvider(...);
    case 'console':
      return new ConsoleNotificationProvider();
    default:
      new Logger('Notify').warn(`NOTIFY_PROVIDER "${name}" is not built yet, using console`);
      return new ConsoleNotificationProvider();
  }
}

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Notification])],
  controllers: [NotificationsController],
  providers: [NotificationsService, { provide: NOTIFICATION_PROVIDER, useFactory: createProvider }],
  exports: [NotificationsService, NOTIFICATION_PROVIDER],
})
export class NotificationsModule {}
