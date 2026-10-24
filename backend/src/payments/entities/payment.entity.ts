import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";
import { numericTransformer } from "../../database/column-helpers";

@Entity("payments")
@Index(["supervisorId"])
@Index(["status"])
export class Payment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "farmer_id", type: "int", unique: true })
  farmerId: number;

  @Column({ name: "supervisor_id", type: "int" })
  supervisorId: number;

  @Column({ name: "plan_id", type: "int", nullable: true })
  planId?: number;

  @Column({ name: "plan_code", type: "text", nullable: true })
  planCode?: string;

  @Column({ name: "plan_title", type: "text", nullable: true })
  planTitle?: string;

  @Column({
    type: "numeric",
    precision: 12,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  amount: number;

  @Column({
    name: "gross_amount",
    type: "numeric",
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  grossAmount?: number;

  @Column({
    name: "organization_amount",
    type: "numeric",
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  organizationAmount?: number;

  @Column({
    name: "supervisor_amount",
    type: "numeric",
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  supervisorAmount?: number;

  @Column({
    name: "organization_deduction",
    type: "numeric",
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  organizationDeduction?: number;

  @Column({ type: "varchar", length: 10, default: "INR" })
  currency: string;

  @Column({ type: "varchar", length: 20, default: "pending" })
  status: "pending" | "paid";

  @Column({ name: "txn_id", type: "text", unique: true })
  txnId: string;

  @Column({ name: "upi_id", type: "text", nullable: true })
  upiId?: string;

  @Column({ name: "company_name", type: "text", nullable: true })
  companyName?: string;

  @Column({ type: "jsonb", nullable: true })
  proof?: any;

  @Column({ name: "proof_status", type: "varchar", length: 20, nullable: true })
  proofStatus?: "submitted" | "confirmed" | "rejected";

  @Column({ name: "proof_review", type: "jsonb", nullable: true })
  proofReview?: any;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @Column({ name: "paid_at", type: "timestamptz", nullable: true })
  paidAt?: Date;
}
