import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { numeric } from '../common/place.entity';

export const AgreementStatus = {
  Pending: 'pending', Changes: 'changes_requested', Accepted: 'accepted',
  Rejected: 'rejected', Expired: 'expired', Cancelled: 'cancelled', Ended: 'ended',
} as const;

// One farmer's request for one supervisor's plan, and the agreement it becomes.
@Entity('supervision_agreements')
export class Agreement {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'farmer_id', type: 'int' }) farmerId: number;
  @Column({ name: 'supervisor_id', type: 'int' }) supervisorId: number;
  @Column({ name: 'plan_code', type: 'varchar', length: 20 }) planCode: string;
  // The terms as they were when requested.
  @Column({ type: 'jsonb' }) plan: { title: string; months: number; price: number; visitsPerMonth: number; frequency: string; services: string[] };
  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numeric }) price: number;
  @Column({ type: 'varchar', length: 20 }) status: string;
  @Column({ type: 'varchar', length: 1000, nullable: true }) notes: string | null;
  @Column({ name: 'requested_start_date', type: 'date' }) requestedStartDate: string;
  @Column({ name: 'start_date', type: 'date', nullable: true }) startDate: string | null;
  @Column({ name: 'end_date', type: 'date', nullable: true }) endDate: string | null;
  // The latest explanation: rejection, requested change or cancellation.
  @Column({ type: 'varchar', length: 1000, nullable: true }) reason: string | null;
  @Column({ type: 'int', default: 1 }) revision: number;
  @Column({ name: 'supersedes_id', type: 'int', nullable: true }) supersedesId: number | null;
  // Set while this agreement waits behind a running one (a renewal or a replacement).
  @Column({ name: 'follows_id', type: 'int', nullable: true }) followsId: number | null;
  @Column({ name: 'expires_at', type: 'timestamptz' }) expiresAt: Date;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}

@Entity('supervision_events')
export class AgreementEvent {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'agreement_id', type: 'int' }) agreementId: number;
  @Column({ type: 'varchar', length: 30 }) action: string;
  @Column({ name: 'actor_role', type: 'varchar', length: 20 }) actorRole: string;
  @Column({ type: 'varchar', length: 1000, nullable: true }) detail: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

// One attempt at the demonstration gateway. No card, UPI or bank data exists anywhere.
@Entity('payments')
export class Payment {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'agreement_id', type: 'int' }) agreementId: number;
  @Column({ name: 'farmer_id', type: 'int' }) farmerId: number;
  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numeric }) amount: number;
  @Column({ name: 'platform_amount', type: 'numeric', precision: 10, scale: 2, transformer: numeric }) platformAmount: number;
  @Column({ name: 'supervisor_amount', type: 'numeric', precision: 10, scale: 2, transformer: numeric }) supervisorAmount: number;
  @Column({ type: 'varchar', length: 12 }) status: string;
  @Column({ type: 'varchar', length: 40 }) reference: string;
  @Column({ name: 'receipt_number', type: 'varchar', length: 30, nullable: true }) receiptNumber: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true }) completedAt: Date | null;
}

/** Unused full months returned through the demonstration gateway when an agreement is terminated. */
@Entity('refunds')
export class Refund {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'agreement_id', type: 'int', unique: true }) agreementId: number;
  @Column({ name: 'farmer_id', type: 'int' }) farmerId: number;
  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numeric }) amount: number;
  @Column({ type: 'int' }) months: number;
  @Column({ type: 'varchar', length: 500 }) reason: string;
  @Column({ type: 'varchar', length: 40 }) reference: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
