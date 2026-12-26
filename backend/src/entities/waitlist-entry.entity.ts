import { localDateTime } from '../common/local-datetime.js';
import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import type { WaitlistStatus } from '../common/roles.js';
import { Doctor } from './doctor.entity.js';
import { FamilyMember } from './family-member.entity.js';
import { User } from './user.entity.js';

/**
 * A patient waiting for a slot with a doctor on a given day.
 * When a slot frees up, the oldest waiting entry gets an offer that holds the
 * slot for WAITLIST_HOLD_MINUTES. If they don't accept in time, it moves on.
 */
@Entity('waitlist_entries')
@Index(['doctorId', 'date', 'status'])
export class WaitlistEntry {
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

  /** Set when the place is for a family member rather than the account holder. */
  @Column({ type: 'int', nullable: true })
  familyMemberId: number | null;

  @ManyToOne(() => FamilyMember, { eager: true, nullable: true })
  @JoinColumn({ name: 'familyMemberId' })
  familyMember: Relation<FamilyMember> | null;

  @Column({ type: 'date' })
  date: string;

  @Column({
    type: 'enum',
    enum: ['waiting', 'offered', 'booked', 'declined', 'expired', 'removed'],
    default: 'waiting',
  })
  status: WaitlistStatus;

  @Column({ type: 'datetime', nullable: true, transformer: localDateTime })
  offeredStartAt: string | null;

  @Column({ type: 'datetime', nullable: true, transformer: localDateTime })
  offerExpiresAt: string | null;

  @Column({ type: 'int', nullable: true })
  appointmentId: number | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  note: string | null;

  @Column({ type: 'datetime', transformer: localDateTime })
  joinedAtLocal: string;

  @CreateDateColumn()
  createdAt: Date;
}
