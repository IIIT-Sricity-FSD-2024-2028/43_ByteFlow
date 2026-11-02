import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import { numericTransformer } from "../../database/column-helpers";

export interface PlanSnapshot {
  id?: number;
  code?: string;
  planNumber?: number;
  title?: string;
  description?: string;
  services?: string[];
  targetCrops?: string[];
  duration?: string;
  price?: number;
  frequency?: string;
  limitations?: string;
}

@Entity("supervisions")
@Index(["supervisorId", "status"])
@Index(["farmerId", "status"])
export class Supervision {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "farmer_id", type: "int" })
  farmerId: number;

  @Column({ name: "farmer_name", type: "text", nullable: true })
  farmerName?: string;

  @Column({ name: "farmer_email", type: "text", nullable: true })
  farmerEmail?: string;

  @Column({ name: "farmer_phone", type: "text", nullable: true })
  farmerPhone?: string;

  @Column({ name: "farmer_location", type: "text", nullable: true })
  farmerLocation?: string;

  @Column({ name: "supervisor_id", type: "int" })
  supervisorId: number;

  @Column({ name: "supervisor_name", type: "text", nullable: true })
  supervisorName?: string;

  @Column({ name: "supervisor_email", type: "text", nullable: true })
  supervisorEmail?: string;

  @Column({ name: "supervisor_phone", type: "text", nullable: true })
  supervisorPhone?: string;

  @Column({ name: "plan_id", type: "int", nullable: true })
  planId?: number;

  @Column({ name: "plan_code", type: "text", nullable: true })
  planCode?: string;

  @Column({ name: "plan_number", type: "int", nullable: true })
  planNumber?: number;

  @Column({ name: "plan_snapshot", type: "jsonb", nullable: true })
  planSnapshot?: PlanSnapshot;

  @Column({ type: "text", nullable: true })
  notes?: string;

  @Column({ name: "requested_start_date", type: "varchar", length: 40, nullable: true })
  requestedStartDate?: string;

  @Column({ name: "start_date", type: "varchar", length: 40, nullable: true })
  startDate?: string;

  @Column({ name: "end_date", type: "varchar", length: 40, nullable: true })
  endDate?: string;

  @Column({ name: "billing_cycle", type: "varchar", length: 20, nullable: true })
  billingCycle?: string;

  @Column({ name: "farm_size", type: "text", nullable: true })
  farmSize?: string;

  @Column({
    name: "farm_size_multiplier",
    type: "numeric",
    precision: 8,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  farmSizeMultiplier?: number;

  @Column({
    name: "calculated_price",
    type: "numeric",
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  calculatedPrice?: number;

  @Column({
    name: "total_price",
    type: "numeric",
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  totalPrice?: number;

  @Column({ type: "varchar", length: 20, default: "pending" })
  status:
    | "pending"
    | "accepted"
    | "rejected"
    | "cancelled"
    | "changes_requested"
    | "expired";

  /** Deadline for a pending request (7 days after submission/resubmission). */
  @Column({ name: "expires_at", type: "timestamptz", nullable: true })
  expiresAt?: Date;

  /** Supervisor's explanation when they ask the farmer to change the request. */
  @Column({ name: "change_request", type: "text", nullable: true })
  changeRequest?: string;

  @Column({ name: "change_requested_at", type: "timestamptz", nullable: true })
  changeRequestedAt?: Date;

  /** Previous request this one replaces (Request Again keeps full traceability). */
  @Column({ name: "supersedes_id", type: "int", nullable: true })
  supersedesId?: number;

  /** 1 for the original submission; incremented on each farmer resubmit. */
  @Column({ type: "int", default: 1 })
  revision: number;

  /** Append-only lifecycle log: {at, action, actorId, actorRole, from, to, notes}. */
  @Column({ type: "jsonb", nullable: true })
  history?: any[];

  @Column({ name: "rejection_reason", type: "text", nullable: true })
  rejectionReason?: string;

  @Column({ name: "cancelled_reason", type: "text", nullable: true })
  cancelledReason?: string;

  @Column({ name: "response_notes", type: "text", nullable: true })
  responseNotes?: string;

  @Column({ name: "responded_at", type: "timestamptz", nullable: true })
  respondedAt?: Date;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
