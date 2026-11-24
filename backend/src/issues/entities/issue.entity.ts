import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import {
  IssueStatus,
  IssuePriority,
  IssueCategory,
} from "../../common/enums/issue-status.enum";

export { IssueStatus, IssuePriority, IssueCategory };

export interface IssueEscalation {
  id: number;
  reason: string;
  by: number;
  at: string;
  status: "open" | "acknowledged" | "resolved";
  acknowledgedBy?: number | null;
  resolvedBy?: number | null;
  resolutionNotes?: string | null;
}

export interface IssueAttachment {
  filename: string;
  originalName: string;
  mimetype: string;
  size: number;
  uploadedBy: number;
  uploadedAt: string;
}

export interface IssueHistory {
  date: string;
  action: string;
  user: string;
  notes?: string;
}

@Entity("issues")
export class Issue {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "text" })
  title: string;

  @Column({ type: "text", nullable: true })
  description: string;

  @Column({ type: "varchar", length: 30 })
  category: IssueCategory;

  @Index()
  @Column({ type: "varchar", length: 20 })
  priority: IssuePriority;

  @Index()
  @Column({ type: "varchar", length: 20, default: IssueStatus.OPEN })
  status: IssueStatus;

  @Column({ type: "text", nullable: true })
  location?: string;

  @Index()
  @Column({ name: "reporter_id", type: "int" })
  reporterId: number;

  @Index()
  @Column({ name: "assignee_id", type: "int", nullable: true })
  assigneeId?: number;

  @Column({ name: "resolution_notes", type: "text", nullable: true })
  resolutionNotes?: string;

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  history: IssueHistory[];

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  attachments?: IssueAttachment[];

  /** The task this issue is about; the task is on hold until the issue is closed. */
  @Column({ name: "task_id", type: "int", nullable: true })
  taskId?: number | null;

  @Column({ name: "reopen_count", type: "int", default: 0 })
  reopenCount?: number;

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  escalations?: IssueEscalation[];

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  reporter?: {
    id: number;
    name: string;
    role: string;
    email?: string;
    phone?: string;
  };

  assignee?: {
    id: number;
    name: string;
    role: string;
    email?: string;
    phone?: string;
  };
}
