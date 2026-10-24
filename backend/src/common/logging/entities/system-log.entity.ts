import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
} from "typeorm";

export type LogLevel = "INFO" | "WARNING" | "ERROR" | "CRITICAL" | "DEBUG";

@Entity("system_logs")
@Index(["timestamp"])
export class SystemLogRecord {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "timestamptz" })
  timestamp: Date;

  @Column({ type: "varchar", length: 10 })
  level: LogLevel;

  @Column({ type: "varchar", length: 60 })
  event: string;

  @Column({ type: "varchar", length: 60 })
  module: string;

  @Column({ type: "text", nullable: true })
  endpoint?: string;

  @Column({ name: "http_status", type: "int", nullable: true })
  httpStatus?: number;

  @Column({ name: "user_id", type: "int", nullable: true })
  userId?: number;

  @Column({ name: "user_role", type: "varchar", length: 40, nullable: true })
  userRole?: string;

  @Column({ name: "error_message", type: "text", nullable: true })
  errorMessage?: string;

  @Column({ type: "jsonb", nullable: true })
  metadata?: Record<string, any>;
}
