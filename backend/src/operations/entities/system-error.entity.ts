import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
} from "typeorm";

export type SystemErrorType =
  | "Frontend Error"
  | "Backend Error"
  | "API Error"
  | "Database Error"
  | "Authentication Error"
  | "Authorization Error"
  | "Network Error"
  | "Resource/Task Management Error"
  | "Weather Service Error"
  | "Unknown/System Error";

export type SystemErrorSeverity = "Low" | "Medium" | "High" | "Critical";

export type SystemErrorStatus =
  | "Open"
  | "Investigating"
  | "In Progress"
  | "Resolved"
  | "Closed";

export interface SystemErrorStatusHistory {
  from: string;
  to: string;
  changedBy: string;
  changedAt: Date;
  note?: string;
}

export interface SystemErrorNote {
  id: string;
  author: string;
  text: string;
  createdAt: Date;
}

@Entity("system_errors")
@Index(["status"])
@Index(["createdAt"])
export class SystemError {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "error_id", type: "varchar", length: 40, unique: true })
  errorId: string;

  @Column({ type: "text" })
  title: string;

  @Column({ type: "text" })
  message: string;

  @Column({ type: "varchar", length: 60 })
  type: SystemErrorType;

  @Column({ type: "varchar", length: 60 })
  module: string;

  @Column({ type: "varchar", length: 20 })
  severity: SystemErrorSeverity;

  @Column({ type: "varchar", length: 20, default: "Open" })
  status: SystemErrorStatus;

  @Column({ name: "affected_user", type: "text", nullable: true })
  affectedUser?: string;

  @Column({ name: "affected_user_role", type: "text", nullable: true })
  affectedUserRole?: string;

  @Column({ type: "text", nullable: true })
  endpoint?: string;

  @Column({ type: "varchar", length: 10, nullable: true })
  method?: string;

  @Column({ name: "status_code", type: "int", nullable: true })
  statusCode?: number;

  @Column({ type: "text", nullable: true })
  stack?: string;

  @Column({ name: "assigned_to", type: "text", nullable: true })
  assignedTo?: string;

  @Column({ name: "resolution_notes", type: "text", nullable: true })
  resolutionNotes?: string;

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  notes: SystemErrorNote[];

  @Column({ name: "status_history", type: "jsonb", default: () => "'[]'::jsonb" })
  statusHistory: SystemErrorStatusHistory[];

  @Column({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @Column({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
