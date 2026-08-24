import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";
import {
  IssueStatus,
  IssuePriority,
  IssueCategory,
} from "../../common/enums/issue-status.enum";

export { IssueStatus, IssuePriority, IssueCategory };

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

  @Column()
  title: string;

  @Column({ nullable: true })
  description: string;

  @Column({ type: "enum", enum: IssueCategory })
  category: IssueCategory;

  @Column({ type: "enum", enum: IssuePriority })
  priority: IssuePriority;

  @Column({ type: "enum", enum: IssueStatus, default: IssueStatus.OPEN })
  status: IssueStatus;

  @Column({ nullable: true })
  location?: string;

  @Column({ default: 1 })
  reporterId: number;

  @Column({ nullable: true })
  assigneeId?: number;

  @Column({ nullable: true })
  resolutionNotes?: string;

  @Column("simple-json", { default: "[]" })
  history: IssueHistory[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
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
