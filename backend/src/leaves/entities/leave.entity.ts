import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";

@Entity("leaves")
@Index(["userId"])
export class Leave {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "user_id", type: "int" })
  userId: number;

  @Column({ name: "leave_type", type: "varchar", length: 40, default: "annual" })
  leaveType: string;

  @Column({ name: "start_date", type: "varchar", length: 20 })
  startDate: string;

  @Column({ name: "end_date", type: "varchar", length: 20 })
  endDate: string;

  @Column({ name: "total_days", type: "int", default: 1 })
  totalDays: number;

  @Column({ type: "text", nullable: true })
  reason: string;

  @Column({ type: "varchar", length: 20, default: "pending" })
  status: "pending" | "approved" | "rejected";

  @Column({ name: "approver_id", type: "int", nullable: true })
  approverId?: number;

  @Column({ name: "approved_at", type: "timestamptz", nullable: true })
  approvedAt?: Date;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
