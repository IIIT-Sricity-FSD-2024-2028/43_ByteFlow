import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
} from "typeorm";

export type SecurityEventType =
  | "FAILED_LOGIN"
  | "AUTH_FAILURE"
  | "UNAUTHORIZED_ACCESS"
  | "FORBIDDEN_ACCESS";

/**
 * One table serves both security-event shapes used by the app:
 *  - the security-events module (eventType/endpoint/method/statusCode/ipAddress)
 *  - SystemLoggingService (severity/source/status/userIdentifier/metadata)
 * All shape-specific columns are nullable so neither producer is lossy.
 */
@Entity("security_events")
@Index(["timestamp"])
export class SecurityEvent {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "timestamptz" })
  timestamp: Date;

  @Column({ name: "event_type", type: "varchar", length: 60 })
  eventType: string;

  @Column({ type: "text", nullable: true })
  endpoint?: string;

  @Column({ type: "varchar", length: 10, nullable: true })
  method?: string;

  @Column({ name: "status_code", type: "int", nullable: true })
  statusCode?: number;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column({ name: "user_id", type: "text", nullable: true })
  userId?: string;

  @Column({ name: "ip_address", type: "text", nullable: true })
  ipAddress?: string;

  @Column({ type: "varchar", length: 20, nullable: true })
  severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

  @Column({ type: "text", nullable: true })
  source?: string;

  @Column({ type: "varchar", length: 20, nullable: true })
  status?: "DETECTED" | "INVESTIGATING" | "RESOLVED" | "DISMISSED";

  @Column({ name: "user_identifier", type: "text", nullable: true })
  userIdentifier?: string;

  @Column({ type: "jsonb", nullable: true })
  metadata?: Record<string, any>;
}
