import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { Doctor } from './doctor.entity.js';

/** Days a doctor is away. No slots exist on these days, whatever the weekly hours say. */
@Entity('time_off')
@Index(['doctorId', 'toDate'])
export class TimeOff {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  doctorId: number;

  @ManyToOne(() => Doctor, (d) => d.timeOff, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'doctorId' })
  doctor: Relation<Doctor>;

  @Column({ type: 'date' })
  fromDate: string;

  @Column({ type: 'date' })
  toDate: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  reason: string | null;
}
