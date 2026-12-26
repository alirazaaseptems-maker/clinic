import { Logger } from '@nestjs/common';
import { NotificationProvider } from './provider.js';

export class ConsoleNotificationProvider implements NotificationProvider {
  readonly channel = 'console';
  private readonly logger = new Logger('Notify');

  async send(toPhone: string, message: string): Promise<void> {
    this.logger.log(`to ${toPhone}: ${message}`);
  }
}
