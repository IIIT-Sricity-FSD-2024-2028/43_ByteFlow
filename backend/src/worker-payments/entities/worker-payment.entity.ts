import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import { numericTransformer } from "../../database/column-helpers";

export enum WorkerPaymentStatus {
  PENDING = "pending",
  PAID = "paid",
  FAILED = "failed",
  CANCELLED = "cancelled",
}

@Entity("worker_payments")
@Index(["farmerId", "status"])
@Index(["workerId", "status"])
export class WorkerPayment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "farmer_id", type: "int" })
  farmerId: number;

  @Column({ name: "worker_id", type: "int" })
  workerId: number;

  @Column({ name: "period_start", type: "date" })
  periodStart: string;

  @Column({ name: "period_end", type: "date" })
  periodEnd: string;

  @Column({
    name: "wage_rate",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  wageRate: number;

  @Column({ name: "eligible_days", type: "int", default: 0 })
  eligibleDays: number;

  @Column({
    name: "total_hours_worked",
    type: "numeric",
    precision: 10,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  totalHoursWorked: number;

  @Column({
    name: "calculated_amount",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  calculatedAmount: number;

  @Column({
    name: "actual_amount",
    type: "numeric",
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  actualAmount: number;

  @Column({ type: "varchar", length: 20, default: WorkerPaymentStatus.PENDING })
  status: WorkerPaymentStatus;

  @Column({ name: "payment_date", type: "varchar", length: 30, nullable: true })
  paymentDate: string;

  @Column({ name: "payment_method", type: "varchar", length: 40, nullable: true })
  paymentMethod: string;

  @Column({ name: "transaction_ref", type: "text", nullable: true })
  transactionRef: string;

  @Column({ type: "text", nullable: true })
  notes: string;

  @Column({ name: "attendance_details", type: "jsonb", nullable: true })
  attendanceDetails: any;

  @Column({ name: "created_by", type: "int", nullable: true })
  createdBy: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
