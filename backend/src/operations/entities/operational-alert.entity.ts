import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
} from "typeorm";

export type AlertSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type AlertStatus = "OPEN" | "ACKNOWLEDGED" | "RESOLVED";
export type AlertSource = "SYSTEM_ERROR" | "REPEATED_FAILURE" | "CRITICAL_ERROR";

@Entity("alerts")
@Index(["status"])
@Index(["signature"])
export class OperationalAlert {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "alert_id", type: "varchar", length: 40, unique: true })
  alertId: string;

  @Column({ type: "text" })
  title: string;

  @Column({ type: "text" })
  message: string;

  @Column({ type: "varchar", length: 20 })
  severity: AlertSeverity;

  @Column({ type: "varchar", length: 20, default: "OPEN" })
  status: AlertStatus;

  @Column({ type: "varchar", length: 30 })
  source: AlertSource;

  @Column({ type: "varchar", length: 60 })
  module: string;

  @Column({ type: "text" })
  signature: string;

  @Column({ name: "occurrence_count", type: "int", default: 1 })
  occurrenceCount: number;

  @Column({ name: "first_seen_at", type: "timestamptz" })
  firstSeenAt: Date;

  @Column({ name: "last_seen_at", type: "timestamptz" })
  lastSeenAt: Date;

  @Column({ name: "linked_incident_id", type: "int", nullable: true })
  linkedIncidentId?: number;

  @Column({ name: "created_by", type: "text", nullable: true })
  createdBy: string;

  @Column({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @Column({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
