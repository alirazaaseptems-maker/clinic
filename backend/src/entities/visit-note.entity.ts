import { Column, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/**
 * What the doctor wrote for a visit. `findings` is for doctors only.
 * `advice` and `followUpDate` are also shown to the patient.
 */
@Entity('visit_notes')
export class VisitNote {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  appointmentId: number;

  @Column({ type: 'text', nullable: true })
  findings: string | null;

  @Column({ type: 'text', nullable: true })
  advice: string | null;

  @Column({ type: 'date', nullable: true })
  followUpDate: string | null;

  @UpdateDateColumn()
  updatedAt: Date;
}
