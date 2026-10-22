import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";
import { TaskStatus, TaskPriority } from "../../common/enums/task-status.enum";

export { TaskStatus, TaskPriority };

@Entity("tasks")
export class Task {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  title: string;

  @Column({ nullable: true })
  description?: string;

  @Column({ nullable: true })
  detailedDescription?: string;

  @Column({ type: "enum", enum: TaskStatus, default: TaskStatus.PENDING })
  status: TaskStatus;

  @Column({ type: "enum", enum: TaskPriority })
  priority: TaskPriority;

  @Column({ nullable: true })
  deadline?: string;

  @Column({ nullable: true })
  deadlineTime?: string;

  @Column({ nullable: true })
  location?: string;

  @Column({ nullable: true })
  fieldSize?: string;

  @Column({ nullable: true })
  distance?: string;

  @Column({ nullable: true })
  duration?: string;

  @Column("simple-array", { default: "" })
  assignedWorkers: number[];

  @Column({ default: 0 })
  currentWorkers: number;

  @Column({ default: 1 })
  totalWorkers: number;

  @Column("simple-array", { default: "" })
  equipment: string[];

  @Column({ default: 1 })
  createdBy: number;

  @Column({ nullable: true })
  inspectionRequestId?: number;

  /** Worker's inspection request and the farmer's inspection result. */
  @Column("simple-json", { nullable: true })
  completionReport?: {
    submittedBy: number;
    submittedAt: string;
    note?: string;
    reviewedBy?: number;
    reviewedAt?: string;
    decision?: "approved" | "sent-back";
    /** Inspection notes on approval, or what still needs doing when sent back. */
    reviewReason?: string;
  } | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
