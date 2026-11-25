import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";

/**
 * One immutable snapshot of what the supervisor submitted.
 *
 * A resubmission always creates a new row. UPDATE/DELETE are blocked by a
 * database trigger installed in the verification workflow migration, so an
 * administrator can always prove which version was reviewed.
 */
@Entity("verification_submissions")
@Index(["verificationId", "version"], { unique: true })
export class VerificationSubmission {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "verification_id", type: "int" })
  verificationId: number;

  @Column({ type: "int" })
  version: number;

  @Column({ type: "varchar", length: 30 })
  status: string;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  personal: any;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  education: any;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  experience: any;

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  certifications: any[];

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  identity: any;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  consent: any;

  /**
   * Immutable snapshot of the supervisor's farm/service location at submission
   * time: coordinates, accuracy, source and structured address. The current
   * location can be edited on `users`; this is the evidence the reviewer saw.
   */
  @Column({ type: "jsonb", nullable: true })
  workplace?: any | null;

  @Column({ name: "duplicate_flags", type: "jsonb", default: () => "'[]'::jsonb" })
  duplicateFlags: any[];

  @Column({ name: "idempotency_key", type: "varchar", length: 100, nullable: true })
  idempotencyKey?: string | null;

  @Column({ type: "boolean", default: false })
  legacy: boolean;

  @Column({ name: "submitted_at", type: "timestamptz" })
  submittedAt: Date;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
