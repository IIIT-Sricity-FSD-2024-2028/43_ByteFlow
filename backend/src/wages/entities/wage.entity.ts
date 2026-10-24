import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";
import { numericTransformer } from "../../database/column-helpers";

@Entity("wages")
@Index(["userId", "month"])
export class Wage {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "user_id", type: "int" })
  userId: number;

  @Column({ type: "varchar", length: 30 })
  month: string;

  @Column({ type: "int", nullable: true })
  year?: number;

  @Column({
    name: "hours_worked",
    type: "numeric",
    precision: 10,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  hoursWorked: number;

  @Column({
    name: "daily_rate",
    type: "numeric",
    precision: 10,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  dailyRate: number;

  @Column({
    name: "total_amount",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  totalAmount: number;

  @Column({ name: "payment_status", type: "varchar", length: 20, default: "pending" })
  paymentStatus: "paid" | "pending";

  @Column({ name: "payment_date", type: "varchar", length: 30, nullable: true })
  paymentDate?: string;

  @Column({
    name: "basic_wage",
    type: "numeric",
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  basicWage?: number;

  @Column({
    type: "numeric",
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  bonus?: number;

  @Column({
    type: "numeric",
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  deductions?: number;

  @Column({
    name: "net_wage",
    type: "numeric",
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  netWage?: number;

  @Column({ type: "varchar", length: 20, nullable: true })
  status?: string;

  @Column({ name: "created_by", type: "int", nullable: true })
  createdBy?: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
