import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import { numericTransformer } from "../../database/column-helpers";

@Entity("worker_farmer_requests")
@Index(["farmerId", "status"])
@Index(["workerId", "status"])
export class WorkerFarmerRequest {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "worker_id", type: "int" })
  workerId: number;

  @Column({ name: "worker_name", type: "text", nullable: true })
  workerName?: string;

  @Column({ name: "worker_email", type: "text", nullable: true })
  workerEmail?: string;

  @Column({ name: "worker_phone", type: "text", nullable: true })
  workerPhone?: string;

  @Column({ name: "farmer_id", type: "int" })
  farmerId: number;

  @Column({ name: "farmer_name", type: "text", nullable: true })
  farmerName?: string;

  @Column({ name: "farmer_location", type: "text", nullable: true })
  farmerLocation?: string;

  @Column({
    name: "daily_wage_rate",
    type: "numeric",
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  dailyWageRate?: number;

  @Column({ type: "varchar", length: 20, default: "pending" })
  status: "pending" | "accepted" | "rejected" | "cancelled" | "ended";

  @Column({ type: "varchar", length: 30, default: "worker_request" })
  type: "worker_request" | "farmer_invitation";

  @Column({ name: "rejection_reason", type: "text", nullable: true })
  rejectionReason?: string;

  @Column({ name: "cancelled_reason", type: "text", nullable: true })
  cancelledReason?: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
