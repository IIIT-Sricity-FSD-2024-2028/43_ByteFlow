import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";

export interface VerificationAuditEntry {
  id: number;
  verificationId: number;
  userId: number;
  action: string;
  performedBy: number;
  performedByRole?: string;
  details?: string;
  timestamp: Date;
}

@Entity("verification_audit_log")
@Index(["userId"])
@Index(["timestamp"])
export class VerificationAuditLog {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "verification_id", type: "int", nullable: true })
  verificationId?: number;

  @Column({ name: "user_id", type: "int" })
  userId: number;

  @Column({ type: "text" })
  action: string;

  @Column({ name: "performed_by", type: "int" })
  performedBy: number;

  @Column({ name: "performed_by_role", type: "varchar", length: 40, nullable: true })
  performedByRole?: string;

  @Column({ type: "text", nullable: true })
  details?: string;

  /** Submission version the action applied to, when relevant. */
  @Column({ name: "submission_version", type: "int", nullable: true })
  submissionVersion?: number | null;

  @CreateDateColumn({ name: "timestamp", type: "timestamptz" })
  timestamp: Date;
}
