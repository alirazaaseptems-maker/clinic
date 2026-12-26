import { localDateTime } from '../common/local-datetime.js';
import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** The latest one-time code for a phone number (forgot password, claiming a walk-in record). */
@Entity('phone_codes')
export class PhoneCode {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 20, unique: true })
  phone: string;

  @Column({ length: 100 })
  codeHash: string;

  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ type: 'datetime', transformer: localDateTime })
  sentAt: string;

  @Column({ type: 'datetime', transformer: localDateTime })
  expiresAt: string;
}
