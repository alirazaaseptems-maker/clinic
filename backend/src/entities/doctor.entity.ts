import { Column, Entity, JoinColumn, OneToMany, OneToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { TimeOff } from './time-off.entity.js';
import { User } from './user.entity.js';
import { WorkingHours } from './working-hours.entity.js';

@Entity('doctors')
export class Doctor {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @OneToOne(() => User, { eager: true })
  @JoinColumn({ name: 'userId' })
  user: Relation<User>;

  @Column({ length: 120 })
  specialty: string;

  /** Length of one visit in minutes. */
  @Column({ type: 'smallint', default: 20 })
  slotMinutes: number;

  @Column({ type: 'varchar', length: 60, nullable: true })
  room: string | null;

  @Column({ type: 'int', nullable: true })
  feePkr: number | null;

  @Column({ default: true })
  active: boolean;

  /** "Running late" for one day only: it counts when delayDate is today. */
  @Column({ type: 'smallint', default: 0 })
  delayMinutes: number;

  @Column({ type: 'date', nullable: true })
  delayDate: string | null;

  @OneToMany(() => TimeOff, (t) => t.doctor)
  timeOff: Relation<TimeOff[]>;

  @OneToMany(() => WorkingHours, (h) => h.doctor)
  hours: Relation<WorkingHours[]>;
}
