import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";

/**
 * A privately stored verification file. `submission_id` stays NULL between
 * upload and submission; a submitted document can never be re-pointed at a
 * different version (enforced by a database trigger).
 */
@Entity("verification_documents")
@Index(["verificationId"])
@Index(["submissionId"])
@Index(["ownerUserId"])
export class VerificationDocument {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "verification_id", type: "int", nullable: true })
  verificationId?: number | null;

  @Column({ name: "submission_id", type: "int", nullable: true })
  submissionId?: number | null;

  @Column({ name: "owner_user_id", type: "int" })
  ownerUserId: number;

  @Column({ name: "doc_type", type: "varchar", length: 40 })
  docType: string;

  @Column({ name: "original_name", type: "text" })
  originalName: string;

  @Column({ name: "stored_name", type: "varchar", length: 120 })
  storedName: string;

  @Column({ name: "mime_type", type: "varchar", length: 80 })
  mimeType: string;

  @Column({ name: "size_bytes", type: "int" })
  sizeBytes: number;

  @Column({ type: "int", nullable: true })
  width?: number | null;

  @Column({ type: "int", nullable: true })
  height?: number | null;

  @Column({ name: "sha256", type: "varchar", length: 64 })
  sha256: string;

  @Column({ name: "capture_meta", type: "jsonb", default: () => "'{}'::jsonb" })
  captureMeta: any;

  @CreateDateColumn({ name: "uploaded_at", type: "timestamptz" })
  uploadedAt: Date;
}
