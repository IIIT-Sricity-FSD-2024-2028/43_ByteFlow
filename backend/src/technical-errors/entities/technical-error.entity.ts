import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
} from "typeorm";

export type ErrorSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type ErrorStatus = "OPEN" | "RESOLVED";

export interface AdminNote {
  id: number;
  note: string;
  addedBy: string;
  addedAt: Date;
}

@Entity("technical_errors")
@Index(["timestamp"])
export class TechnicalError {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "timestamptz" })
  timestamp: Date;

  @Column({ name: "status_code", type: "int" })
  statusCode: number;

  @Column({ type: "text" })
  endpoint: string;

  @Column({ type: "varchar", length: 10 })
  method: string;

  @Column({ name: "error_message", type: "text" })
  errorMessage: string;

  @Column({ name: "error_name", type: "text" })
  errorName: string;

  @Column({ type: "varchar", length: 20, default: "MEDIUM" })
  severity: ErrorSeverity;

  @Column({ type: "varchar", length: 20, default: "OPEN" })
  status: ErrorStatus;

  @Column({ type: "text", nullable: true })
  stack?: string;

  @Column({ name: "admin_notes", type: "jsonb", default: () => "'[]'::jsonb" })
  adminNotes: AdminNote[];

  @Column({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @Column({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
