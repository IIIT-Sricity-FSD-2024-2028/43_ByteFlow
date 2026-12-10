import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { RoleRecord } from '../rbac/rbac.entity';
import { Role } from '../rbac/roles';

// Status values carried over from the original application.
export enum AccountStatus {
  Active = 'active',
  PendingVerification = 'PENDING_VERIFICATION',
  Pending = 'pending',
  Blocked = 'blocked',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 254, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 15, unique: true, nullable: true })
  phone: string | null;

  @Column({ name: 'password_hash', type: 'varchar', length: 100, select: false })
  passwordHash: string;

  @Column({ type: 'varchar', length: 40 })
  role: Role;

  @ManyToOne(() => RoleRecord)
  @JoinColumn({ name: 'role' })
  roleRecord?: RoleRecord;

  @Column({ type: 'varchar', length: 40, default: AccountStatus.Active })
  status: AccountStatus;

  // Derived from the saved farmer profile and farm location.
  @Column({ name: 'farmer_profile_completed', type: 'boolean', default: false })
  farmerProfileCompleted: boolean;

  // Not stored: set per request from the farmer's agreement and payment records.
  farmAccessUnlocked?: boolean;
  /** A paid term has ended: records can be read but farm work cannot be changed. */
  farmReadOnly?: boolean;

  // Worker profile saved in full.
  @Column({ name: 'profile_completed', type: 'boolean', default: false })
  profileCompleted: boolean;

  // Set while a supervisor's verification is approved and in date.
  @Column({ name: 'verified_until', type: 'timestamptz', nullable: true })
  verifiedUntil: Date | null;

  @Column({ name: 'created_by', type: 'int', nullable: true })
  createdBy: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
