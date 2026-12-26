import { localDateTime } from '../common/local-datetime.js';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import type { AppointmentSource, AppointmentStatus } from '../common/roles.js';
import { Doctor } from './doctor.entity.js';
import { User } from './user.entity.js';

/**
 * Double booking is blocked by the database itself:
 * the unique index covers (doctorId, startAt, slotLock). slotLock is 1 while the
 * appointment holds the slot and NULL once cancelled. MySQL lets any number of
 * NULLs share a unique index, so cancelled rows never block a new booking, while
 * two live bookings for the same doctor and time can never both be saved.
 */
@Entity('appointments')
@Index('uq_doctor_slot', ['doctorId', 'startAt', 'slotLock'], { unique: true })
@Index(['patientId', 'startAt'])
@Index(['startAt'])
export class Appointment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  doctorId: number;

  @ManyToOne(() => Doctor, { eager: true })
  @JoinColumn({ name: 'doctorId' })
  doctor: Relation<Doctor>;

  @Column()
  patientId: number;

  @ManyToOne(() => User, { eager: true })
  @JoinColumn({ name: 'patientId' })
  patient: Relation<User>;

  /** Clinic-local "YYYY-MM-DD HH:mm:ss" */
  @Column({ type: 'datetime', transformer: localDateTime })
  startAt: string;

  @Column({ type: 'datetime', transformer: localDateTime })
  endAt: string;

  @Column({
    type: 'enum',
    enum: ['booked', 'checked_in', 'completed', 'no_show', 'cancelled'],
    default: 'booked',
  })
  status: AppointmentStatus;

  @Column({ type: 'tinyint', nullable: true, default: 1 })
  slotLock: number | null;

  @Column({ type: 'enum', enum: ['app', 'walk_in', 'phone', 'waitlist'], default: 'app' })
  source: AppointmentSource;

  @Column({ type: 'varchar', length: 255, nullable: true })
  reason: string | null;

  @Column({ type: 'int', nullable: true })
  bookedById: number | null;

  @Column({ type: 'int', nullable: true })
  rescheduledFromId: number | null;

  @Column({ type: 'datetime', nullable: true, transformer: localDateTime })
  cancelledAt: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  cancelledBy: 'patient' | 'staff' | null;

  @Column({ type: 'datetime', nullable: true, transformer: localDateTime })
  reminder24hSentAt: string | null;

  @Column({ type: 'datetime', nullable: true, transformer: localDateTime })
  reminder1hSentAt: string | null;

  @CreateDateColumn()
  createdAt: Date;

  /** Clinic-local time the booking was made, used for reminder rules. */
  @Column({ type: 'datetime', transformer: localDateTime })
  bookedAtLocal: string;

  @UpdateDateColumn()
  updatedAt: Date;
}
