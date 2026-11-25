import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";

/**
 * A persisted "request more information" ask attached to a submission
 * version. The old implementation only flipped the status, which made the
 * reviewer's reason invisible to the supervisor.
 */
@Entity("verification_info_requests")
@Index(["verificationId", "submissionVersion"])
export class VerificationInfoRequest {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "verification_id", type: "int" })
  verificationId: number;

  @Column({ name: "submission_version", type: "int" })
  submissionVersion: number;

  @Column({ type: "text" })
  reason: string;

  @Column({ name: "requested_by", type: "int" })
  requestedBy: number;

  @Column({ name: "requested_role", type: "varchar", length: 40, nullable: true })
  requestedRole?: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @Column({ name: "resolved_at", type: "timestamptz", nullable: true })
  resolvedAt?: Date | null;

  @Column({ name: "resolved_by", type: "int", nullable: true })
  resolvedBy?: number | null;
}
