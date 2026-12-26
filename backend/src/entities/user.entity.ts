import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { Role } from '../common/roles.js';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 120 })
  name: string;

  /** Phone is the sign-in id for everyone (e.g. 03001234567). */
  @Column({ length: 20, unique: true })
  phone: string;

  @Column({ type: 'varchar', length: 160, nullable: true })
  email: string | null;

  /** Null for patients that reception added (walk-ins) and who haven't signed up yet. */
  @Column({ type: 'varchar', length: 100, nullable: true, select: false })
  passwordHash: string | null;

  @Column({ type: 'enum', enum: ['patient', 'reception', 'doctor', 'owner'], default: 'patient' })
  role: Role;

  @Column({ default: true })
  active: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
