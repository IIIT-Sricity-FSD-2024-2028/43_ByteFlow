import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
} from "typeorm";

@Entity("leaves")
export class Leave {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ default: "annual" })
  leaveType: string;

  @Column()
  startDate: string;

  @Column()
  endDate: string;

  @Column({ default: 1 })
  totalDays: number;

  @Column({ nullable: true })
  reason: string;

  @Column({ default: "pending" })
  status: "pending" | "approved" | "rejected";

  @Column({ nullable: true })
  approverId?: number;

  @Column({ nullable: true })
  approvedAt?: string;

  @CreateDateColumn()
  createdAt: Date;
}
