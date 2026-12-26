import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { Gender, Lang, Role } from '../common/roles.js';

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

  @Column({ type: 'smallint', nullable: true })
  birthYear: number | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  gender: Gender | null;

  /** Language for the patient's messages. Staff screens are in English. */
  @Column({ type: 'varchar', length: 2, default: 'en' })
  lang: Lang;

  /** Goes up when the password changes, which signs out every older session. */
  @Column({ type: 'int', default: 0 })
  tokenVersion: number;

  @Column({ default: true })
  active: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
