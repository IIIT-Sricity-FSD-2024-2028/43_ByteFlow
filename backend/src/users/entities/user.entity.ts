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

  // ---- supervisor workplace / service location ----
  // The verified position a supervisor actually operates from. This is what
  // the 15 km nearby search measures against — never a registration address or
  // a number inferred from a phone.

  @Column({
    name: "workplace_latitude",
    type: "numeric",
    precision: 10,
    scale: 7,
    nullable: true,
  })
  workplaceLatitude?: string | null;

  @Column({
    name: "workplace_longitude",
    type: "numeric",
    precision: 10,
    scale: 7,
    nullable: true,
  })
  workplaceLongitude?: string | null;

  @Column({ name: "workplace_address", type: "text", nullable: true })
  workplaceAddress?: string | null;

  // The address parts the supervisor confirmed. Kept separately from the free
  // text line so a reviewer can see the district/state the coordinates claim
  // to be in, instead of one opaque string.
  @Column({ name: "workplace_locality", type: "text", nullable: true })
  workplaceLocality?: string | null;

  @Column({ name: "workplace_city", type: "text", nullable: true })
  workplaceCity?: string | null;

  @Column({ name: "workplace_district", type: "text", nullable: true })
  workplaceDistrict?: string | null;

  @Column({ name: "workplace_state", type: "varchar", length: 60, nullable: true })
  workplaceState?: string | null;

  @Column({ name: "workplace_pin", type: "varchar", length: 10, nullable: true })
  workplacePin?: string | null;

  /** How the coordinates were obtained: GPS, MANUAL or LEGACY. */
  @Column({ name: "workplace_source", type: "varchar", length: 20, nullable: true })
  workplaceSource?: string | null;

  /**
   * GPS accuracy in metres, when the point was captured through the browser
   * geolocation API. Null for manually chosen points and legacy rows.
   */
  @Column({
    name: "workplace_accuracy_m",
    type: "numeric",
    precision: 8,
    scale: 1,
    nullable: true,
  })
  workplaceAccuracyM?: string | null;

  /** The supervisor explicitly confirmed this point in the settings UI. */
  @Column({ name: "workplace_confirmed", type: "boolean", nullable: true })
  workplaceConfirmed?: boolean | null;

  @Column({
    name: "service_radius_km",
    type: "numeric",
    precision: 5,
    scale: 1,
    nullable: true,
    default: 15,
  })
  serviceRadiusKm?: string | null;

  @Column({ name: "workplace_set_at", type: "timestamptz", nullable: true })
  workplaceSetAt?: Date | null;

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
