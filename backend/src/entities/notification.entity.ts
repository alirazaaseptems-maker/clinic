import { localDateTime } from '../common/local-datetime.js';
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type NotificationKind =
  | 'confirmation'
  | 'reminder_24h'
  | 'reminder_1h'
  | 'cancellation'
  | 'reschedule'
  | 'waitlist_offer'
  | 'waitlist_expired'
  | 'your_turn'
  | 'delay'
  | 'visit_summary'
  | 'daily_report';

/** Every message the system sends, whichever channel it went through. */
@Entity('notifications')
@Index(['userId', 'createdAt'])
export class Notification {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ length: 20 })
  toPhone: string;

  @Column({ length: 30 })
  kind: NotificationKind;

  @Column({ length: 20 })
  channel: string;

  @Column({ type: 'text' })
  message: string;

  /** The same message in Urdu. Null for staff messages. */
  @Column({ type: 'text', nullable: true })
  messageUr: string | null;

  @Column({ type: 'int', nullable: true })
  appointmentId: number | null;

  @Column({ length: 20, default: 'sent' })
  status: 'sent' | 'failed';

  @Column({ type: 'varchar', length: 255, nullable: true })
  error: string | null;

  @Column({ default: false })
  read: boolean;

  @Column({ type: 'datetime', transformer: localDateTime })
  sentAtLocal: string;

  @CreateDateColumn()
  createdAt: Date;
}
