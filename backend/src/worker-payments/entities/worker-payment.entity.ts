import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";

export enum WorkerPaymentStatus {
  PENDING = "pending",
  PAID = "paid",
  FAILED = "failed",
  CANCELLED = "cancelled",
}

@Entity("worker_payments")
export class WorkerPayment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  farmerId: number;

  @Column()
  workerId: number;

  @Column({ type: "date" })
  periodStart: string;

  @Column({ type: "date" })
  periodEnd: string;

  @Column({ type: "decimal", precision: 10, scale: 2 })
  wageRate: number;

  @Column({ default: 0 })
  eligibleDays: number;

  @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
  totalHoursWorked: number;

  @Column({ type: "decimal", precision: 10, scale: 2 })
  calculatedAmount: number;

  @Column({ type: "decimal", precision: 10, scale: 2, nullable: true })
  actualAmount: number;

  @Column({
    type: "enum",
    enum: WorkerPaymentStatus,
    default: WorkerPaymentStatus.PENDING,
  })
  status: WorkerPaymentStatus;

  @Column({ nullable: true })
  paymentDate: string;

  @Column({ nullable: true })
  paymentMethod: string;

  @Column({ nullable: true })
  transactionRef: string;

  @Column({ nullable: true })
  notes: string;

  @Column({ type: "json", nullable: true })
  attendanceDetails: any;

  @Column({ nullable: true })
  createdBy: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
