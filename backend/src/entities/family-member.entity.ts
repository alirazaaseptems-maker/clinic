import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import type { Gender } from '../common/roles.js';

/** Someone a patient books for on their own account, e.g. a child or a parent. */
@Entity('family_members')
@Index(['userId'])
export class FamilyMember {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ length: 120 })
  name: string;

  @Column({ length: 30 })
  relation: string;

  @Column({ type: 'smallint', nullable: true })
  birthYear: number | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  gender: Gender | null;

  /** Removed people stay here, switched off, so their past visits keep a name. */
  @Column({ default: true })
  active: boolean;
}
