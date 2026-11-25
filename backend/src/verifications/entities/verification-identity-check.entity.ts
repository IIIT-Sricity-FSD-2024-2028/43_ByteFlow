import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";

/** Manual identity comparison recorded by the verification reviewer. */
@Entity("verification_identity_checks")
@Index(["verificationId", "submissionVersion"])
export class VerificationIdentityCheck {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "verification_id", type: "int" })
  verificationId: number;

  @Column({ name: "submission_version", type: "int" })
  submissionVersion: number;

  @Column({ name: "photo_matches_id", type: "boolean" })
  photoMatchesId: boolean;

  @Column({ type: "text", nullable: true })
  notes?: string | null;

  @Column({ name: "reviewer_id", type: "int" })
  reviewerId: number;

  @Column({ name: "reviewer_role", type: "varchar", length: 40, nullable: true })
  reviewerRole?: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
