import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToOne, PrimaryColumn, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';
import { PlaceColumns } from '../common/place.entity';
import { User } from '../users/user.entity';
import type { Draft } from './rules';

const time = (name: string) => ({ name, type: 'timestamptz' as const, nullable: true });

@Entity('supervisor_applications')
export class Application {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'int', unique: true })
  userId: number;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'varchar', length: 30 })
  status: string;

  // What the applicant is editing; each submission keeps its own copy.
  @Column({ type: 'jsonb', default: {} })
  draft: Draft;

  // Keyed hash of the government ID number. The number itself is never stored.
  @Column({ name: 'id_fingerprint', type: 'varchar', length: 64, nullable: true })
  idFingerprint: string | null;

  @Column({ name: 'current_version', type: 'int', default: 0 })
  currentVersion: number;

  @Column({ name: 'claimed_by', type: 'int', nullable: true })
  claimedBy: number | null;

  @Column(time('claimed_at'))
  claimedAt: Date | null;

  @Column({ name: 'reviewer_notes', type: 'varchar', length: 2000, nullable: true })
  reviewerNotes: string | null;

  // Reason shown to the applicant: corrections requested, rejection or suspension.
  @Column({ name: 'decision_reason', type: 'varchar', length: 2000, nullable: true })
  decisionReason: string | null;

  @Column(time('reviewed_at'))
  reviewedAt: Date | null;

  @Column(time('submitted_at'))
  submittedAt: Date | null;

  @Column(time('expires_at'))
  expiresAt: Date | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

@Entity('supervisor_documents')
export class SupervisorDocument {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'application_id', type: 'int' })
  applicationId: number;

  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application?: Application;

  @Column({ name: 'doc_type', type: 'varchar', length: 30 })
  docType: string;

  @Column({ name: 'entry_key', type: 'varchar', length: 36, nullable: true })
  entryKey: string | null;

  @Column({ name: 'original_name', type: 'varchar', length: 120 })
  originalName: string;

  @Column({ name: 'stored_name', type: 'varchar', length: 60 })
  storedName: string;

  @Column({ type: 'varchar', length: 40 })
  mime: string;

  @Column({ type: 'int' })
  size: number;

  @Column({ type: 'varchar', length: 64 })
  sha256: string;

  @Column({ name: 'capture_source', type: 'varchar', length: 20 })
  captureSource: string;

  // Replaced after it was submitted: kept as evidence for the earlier version.
  @Column({ type: 'boolean', default: false })
  superseded: boolean;

  @CreateDateColumn({ name: 'uploaded_at', type: 'timestamptz' })
  uploadedAt: Date;
}

export interface Review { decision: 'VERIFIED' | 'REJECTED'; reason: string | null; by: number }

@Entity('supervisor_submissions')
@Unique(['applicationId', 'version'])
export class Submission {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'application_id', type: 'int' })
  applicationId: number;

  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application?: Application;

  @Column({ type: 'int' })
  version: number;

  @Column({ type: 'jsonb' })
  data: Draft & { account: { name: string; email: string; phone: string | null }; workplace: object };

  @Column({ name: 'document_ids', type: 'int', array: true })
  documentIds: number[];

  @Column({ type: 'jsonb', default: {} })
  reviews: Record<string, Review>;

  @Column({ name: 'identity_check', type: 'jsonb', nullable: true })
  identityCheck: { photoMatchesId: boolean; notes: string | null; by: number } | null;

  @CreateDateColumn({ name: 'submitted_at', type: 'timestamptz' })
  submittedAt: Date;
}

@Entity('supervisor_events')
export class ApplicationEvent {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'application_id', type: 'int' })
  applicationId: number;

  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application?: Application;

  @Column({ type: 'int' })
  version: number;

  @Column({ type: 'varchar', length: 30 })
  action: string;

  @Column({ name: 'actor_id', type: 'int' })
  actorId: number;

  @Column({ name: 'actor_name', type: 'varchar', length: 100 })
  actorName: string;

  @Column({ type: 'varchar', length: 2000, nullable: true })
  detail: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

@Entity('supervisor_workplaces')
export class Workplace extends PlaceColumns {
  @PrimaryColumn({ name: 'supervisor_id', type: 'int' })
  supervisorId: number;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'supervisor_id' })
  supervisor?: User;
}
