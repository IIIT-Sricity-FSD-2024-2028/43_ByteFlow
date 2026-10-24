import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
} from "typeorm";

export type SystemEventType =
  | "SYSTEM_STARTUP"
  | "SYSTEM_SHUTDOWN"
  | "CONFIG_CHANGE"
  | "BACKUP"
  | "SECURITY_ALERT"
  | "PERFORMANCE_WARNING"
  | "API_FAILURE"
  | "ADMIN_ACTION"
  | "DEPLOYMENT";

@Entity("system_events")
@Index(["timestamp"])
export class SystemEventRecord {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "timestamptz" })
  timestamp: Date;

  @Column({ name: "event_type", type: "varchar", length: 60 })
  eventType: SystemEventType;

  @Column({ type: "text" })
  description: string;

  @Column({ type: "varchar", length: 60 })
  module: string;

  @Column({ type: "varchar", length: 20 })
  severity: "INFO" | "WARNING" | "ERROR";

  @Column({ type: "jsonb", nullable: true })
  metadata?: Record<string, any>;
}
