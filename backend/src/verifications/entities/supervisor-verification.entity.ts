import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

@Entity("supervisor_verifications")
@Index(["userId"], { unique: true })
export class SupervisorVerification {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "user_id", type: "int" })
  userId: number;

  @Column({ type: "varchar", length: 30, default: "PENDING_VERIFICATION" })
  status:
    | "PENDING_VERIFICATION"
    | "UNDER_REVIEW"
    | "INFO_REQUESTED"
    | "VERIFIED"
    | "REJECTED"
    | "SUSPENDED"
    | "EXPIRED";

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  documents: any[];

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  certifications: any[];

  @Column({ type: "jsonb", nullable: true })
  education?: any;

  @Column({ type: "jsonb", nullable: true })
  experience?: any;

  // ---- Structured application data (added by the production workflow) ----
  @Column({ type: "date", nullable: true })
  dob?: string | null;

  @Column({ name: "degree_level", type: "varchar", length: 20, nullable: true })
  degreeLevel?: string | null;

  @Column({ type: "text", nullable: true })
  program?: string | null;

  @Column({ type: "text", nullable: true })
  specialization?: string | null;

  @Column({ name: "institution_id", type: "int", nullable: true })
  institutionId?: number | null;

  @Column({ name: "institution_name", type: "text", nullable: true })
  institutionName?: string | null;

  @Column({ name: "institution_state", type: "varchar", length: 60, nullable: true })
  institutionState?: string | null;

  @Column({ name: "graduation_year", type: "int", nullable: true })
  graduationYear?: number | null;

  @Column({ name: "experience_years", type: "int", nullable: true })
  experienceYears?: number | null;

  @Column({ name: "experience_employer", type: "text", nullable: true })
  experienceEmployer?: string | null;

  @Column({ name: "experience_start_date", type: "date", nullable: true })
  experienceStartDate?: string | null;

  @Column({ name: "gov_id_type", type: "varchar", length: 30, nullable: true })
  govIdType?: string | null;

  @Column({ name: "gov_id_masked", type: "varchar", length: 40, nullable: true })
  govIdMasked?: string | null;

  @Column({ name: "gov_id_hmac", type: "varchar", length: 64, nullable: true })
  govIdHmac?: string | null;

  @Column({ name: "current_submission_version", type: "int", nullable: true })
  currentSubmissionVersion?: number | null;

  @Column({ name: "approved_submission_version", type: "int", nullable: true })
  approvedSubmissionVersion?: number | null;

  @Column({ name: "claimed_by", type: "int", nullable: true })
  claimedBy?: number | null;

  @Column({ name: "claimed_at", type: "timestamptz", nullable: true })
  claimedAt?: Date | null;

  @Column({ name: "info_request_reason", type: "text", nullable: true })
  infoRequestReason?: string | null;

  @Column({ name: "reviewer_notes", type: "text", nullable: true })
  reviewerNotes?: string | null;

  @Column({ name: "reviewed_by", type: "int", nullable: true })
  reviewedBy?: number | null;

  @Column({ name: "reviewed_at", type: "timestamptz", nullable: true })
  reviewedAt?: Date | null;

  @Column({ name: "duplicate_flags", type: "jsonb", default: () => "'[]'::jsonb" })
  duplicateFlags: any[];

  @Column({ name: "consent_accepted", type: "boolean", default: false })
  consentAccepted: boolean;

  @Column({ name: "consent_accepted_at", type: "timestamptz", nullable: true })
  consentAcceptedAt?: Date | null;

  @Column({ name: "consent_version", type: "varchar", length: 20, nullable: true })
  consentVersion?: string | null;

  @Column({ name: "legacy_record", type: "boolean", default: false })
  legacyRecord: boolean;

  @Column({ name: "suspended_reason", type: "text", nullable: true })
  suspendedReason?: string | null;

  @Column({ name: "expires_at", type: "timestamptz", nullable: true })
  expiresAt?: Date | null;

  @Column({ name: "rejection_reason", type: "text", nullable: true })
  rejectionReason?: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
