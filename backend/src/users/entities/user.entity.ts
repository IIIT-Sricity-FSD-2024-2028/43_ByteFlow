import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import { UserRole } from "../../common/enums/role.enum";
import { numericTransformer } from "../../database/column-helpers";

export { UserRole };

@Entity("users")
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "text" })
  name: string;

  @Column({ name: "first_name", type: "text", nullable: true })
  firstName?: string;

  @Column({ name: "last_name", type: "text", nullable: true })
  lastName?: string;

  @Column({ type: "text", nullable: true })
  phone?: string;

  @Column({ type: "text", nullable: true })
  email?: string;

  @Column({ type: "text", nullable: true })
  password?: string;

  @Index()
  @Column({ type: "varchar", length: 40 })
  role: UserRole;

  @Column({ type: "text", nullable: true })
  field?: string;

  @Index()
  @Column({ name: "assigned_supervisor_id", type: "int", nullable: true })
  assignedSupervisorId?: number;

  @Index()
  @Column({ name: "assigned_farmer_id", type: "int", nullable: true })
  assignedFarmerId?: number;

  @Column({ name: "assigned_supervisor_name", type: "text", nullable: true })
  assignedSupervisorName?: string;

  @Index()
  @Column({ type: "varchar", length: 40, default: "active" })
  status: string;

  @Column({ type: "int", default: 0 })
  attendance: number;

  @Column({ type: "int", default: 0 })
  tasks: number;

  @Column({ name: "joined_date", type: "varchar", length: 20, nullable: true })
  joinedDate?: string;

  @Column({ name: "created_by", type: "int", nullable: true })
  createdBy?: number;

  @Column({ name: "job_title", type: "text", nullable: true })
  jobTitle?: string;

  @Column({ type: "text", array: true, nullable: true })
  skills?: string[];

  @Column({ name: "farmer_profile_completed", type: "boolean", default: false })
  farmerProfileCompleted: boolean;

  @Column({ name: "farmer_profile", type: "jsonb", nullable: true })
  farmerProfile?: any;

  @Column({ name: "attendance_location", type: "jsonb", nullable: true })
  attendanceLocation?: any;

  @Column({
    name: "daily_wage_rate",
    type: "numeric",
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  dailyWageRate?: number;

  @Column({ name: "last_inspection", type: "varchar", length: 30, nullable: true })
  lastInspection?: string;

  @Column({ name: "token_version", type: "int", default: 0 })
  tokenVersion: number;

  @Column({ name: "payment_status", type: "varchar", length: 20, nullable: true })
  paymentStatus?: string;

  @Column({ name: "payment_confirmed_at", type: "timestamptz", nullable: true })
  paymentConfirmedAt?: Date;

  @Column({ name: "is_active", type: "boolean", nullable: true })
  isActive?: boolean;

  @Column({ name: "is_available", type: "boolean", nullable: true })
  isAvailable?: boolean;

  @Column({ name: "is_verified", type: "boolean", nullable: true })
  isVerified?: boolean;

  @Column({ name: "approved_by_admin", type: "boolean", nullable: true })
  approvedByAdmin?: boolean;

  @Column({ name: "approved_at", type: "timestamptz", nullable: true })
  approvedAt?: Date;

  @Column({ name: "rejection_reason", type: "text", nullable: true })
  rejectionReason?: string;

  @Column({ type: "jsonb", nullable: true })
  certifications?: any;

  @Column({ name: "verification_documents", type: "jsonb", nullable: true })
  verificationDocuments?: any;

  @Column({ name: "active_plan_id", type: "int", nullable: true })
  activePlanId?: number;

  @Column({ name: "active_plan_code", type: "text", nullable: true })
  activePlanCode?: string;

  @Column({ name: "active_plan_title", type: "text", nullable: true })
  activePlanTitle?: string;

  @Column({ name: "reset_token_hash", type: "text", nullable: true })
  resetTokenHash?: string;

  @Column({ name: "reset_token", type: "text", nullable: true })
  resetToken?: string;

  @Column({ name: "reset_expiry", type: "timestamptz", nullable: true })
  resetExpiry?: Date;

  @Column({ name: "reset_attempts", type: "int", nullable: true })
  resetAttempts?: number;

  @Column({ name: "reset_sent_at", type: "timestamptz", nullable: true })
  resetSentAt?: Date;

  @Column({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt?: Date;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
