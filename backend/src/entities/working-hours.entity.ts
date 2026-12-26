import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { Doctor } from './doctor.entity.js';

/** One working session. A doctor can have several per day (e.g. morning and evening clinic). */
@Entity('working_hours')
@Index(['doctorId', 'weekday'])
export class WorkingHours {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  doctorId: number;

  @ManyToOne(() => Doctor, (d) => d.hours, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'doctorId' })
  doctor: Relation<Doctor>;

  /** 0 = Sunday … 6 = Saturday */
  @Column({ type: 'tinyint' })
  weekday: number;

  @Column({ type: 'time' })
  startTime: string;

  @Column({ type: 'time' })
  endTime: string;
}
