/**
 * The channel messages go out on. Today only the console provider exists,
 * which prints the message to the server log. To send real SMS or WhatsApp
 * messages, add a class that implements this interface and pick it with
 * NOTIFY_PROVIDER in .env (see notifications.module.ts).
 */
export interface NotificationProvider {
  readonly channel: string;
  send(toPhone: string, message: string): Promise<void>;
}

export const NOTIFICATION_PROVIDER = Symbol('NOTIFICATION_PROVIDER');
