import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";

/** Reviewer decision for one document of one submission version. */
@Entity("verification_document_reviews")
@Index(["verificationId", "submissionVersion"])
@Index(["documentId"])
export class VerificationDocumentReview {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "verification_id", type: "int" })
  verificationId: number;

  @Column({ name: "submission_version", type: "int" })
  submissionVersion: number;

  @Column({ name: "document_id", type: "int" })
  documentId: number;

  @Column({ type: "varchar", length: 20 })
  decision: "VERIFIED" | "REJECTED";

  @Column({ type: "text", nullable: true })
  reason?: string | null;

  @Column({ name: "reviewer_id", type: "int" })
  reviewerId: number;

  @Column({ name: "reviewer_role", type: "varchar", length: 40, nullable: true })
  reviewerRole?: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
