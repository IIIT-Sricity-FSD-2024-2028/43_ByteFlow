import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import { TaskStatus, TaskPriority } from "../../common/enums/task-status.enum";

export { TaskStatus, TaskPriority };

@Entity("tasks")
@Index("UQ_tasks_inspection_request", ["inspectionRequestId"], {
  unique: true,
  where: '"inspection_request_id" IS NOT NULL',
})
export class Task {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "text" })
  title: string;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column({ name: "detailed_description", type: "text", nullable: true })
  detailedDescription?: string;

  @Index()
  @Column({ type: "varchar", length: 30, default: TaskStatus.PENDING })
  status: TaskStatus;

  @Column({ type: "varchar", length: 20, default: TaskPriority.MEDIUM })
  priority: TaskPriority;

  @Column({ type: "varchar", length: 40, nullable: true })
  deadline?: string;

  @Column({ name: "deadline_time", type: "varchar", length: 40, nullable: true })
  deadlineTime?: string;

  @Column({ type: "text", nullable: true })
  location?: string;

  @Column({ name: "field_size", type: "text", nullable: true })
  fieldSize?: string;

  @Column({ type: "text", nullable: true })
  distance?: string;

  @Column({ type: "text", nullable: true })
  duration?: string;

  @Column({ name: "current_workers", type: "int", default: 0 })
  currentWorkers: number;

  /** Response window for the current assignment; null for legacy/unassigned tasks. */
  @Column({ name: "acceptance_deadline", type: "timestamptz", nullable: true })
  acceptanceDeadline?: Date | null;

  @Column({ name: "acceptance_status", type: "varchar", length: 20, default: "not-required" })
  acceptanceStatus: "not-required" | "awaiting" | "accepted" | "declined" | "expired";

  @Column({ name: "total_workers", type: "int", default: 1 })
  totalWorkers: number;

  @Column({ type: "text", array: true, nullable: true })
  equipment?: string[];

  @Index()
  @Column({ name: "created_by", type: "int", default: 1 })
  createdBy: number;

  @Column({ name: "crop_id", type: "int", nullable: true })
  cropId?: number;

  /**
   * The activity of the crop plan's accepted timeline that this task executes.
   * A farmer's task must carry both `cropId` and this id: the service checks
   * the crop belongs to the farmer, came from an active plan, and that the
   * activity exists in that plan's accepted version.
   */
  @Column({ name: "plan_activity_id", type: "varchar", length: 60, nullable: true })
  planActivityId?: string | null;

  @Column({ name: "inspection_request_id", type: "int", nullable: true })
  inspectionRequestId?: number;

  @Column({ type: "int", default: 0 })
  progress: number;

  @Column({ name: "started_at", type: "timestamptz", nullable: true })
  startedAt?: Date | null;

  @Column({ name: "start_location", type: "jsonb", nullable: true })
  startLocation?: {
    latitude: number;
    longitude: number;
    accuracy: number;
  } | null;

  /** direct = the farmer picked the workers; open = announced to all their workers, first to claim gets it. */
  @Column({ name: "assignment_mode", type: "varchar", length: 10, default: "direct" })
  assignmentMode: "direct" | "open";

  @Column({ name: "announced_at", type: "timestamptz", nullable: true })
  announcedAt?: Date | null;

  /** Worker who claimed an open task first; null while it is still open. */
  @Column({ name: "claimed_by", type: "int", nullable: true })
  claimedBy?: number | null;

  @Column({ name: "claimed_at", type: "timestamptz", nullable: true })
  claimedAt?: Date | null;

  /**
   * Virtual: hydrated from the task_workers join table by TasksRepository.
   * Not a database column — the join table gives us referential integrity.
   */
  assignedWorkers?: number[];

  /** Worker's inspection request and the farmer's inspection result. */
  @Column({ name: "completion_report", type: "jsonb", nullable: true })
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

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}

@Entity("task_workers")
export class TaskWorker {
  @PrimaryColumn({ name: "task_id", type: "int" })
  taskId: number;

  @PrimaryColumn({ name: "worker_id", type: "int" })
  workerId: number;
}
