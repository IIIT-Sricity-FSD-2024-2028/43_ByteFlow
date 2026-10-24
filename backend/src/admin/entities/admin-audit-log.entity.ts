import {
  Entity,
  Column,
  PrimaryColumn,
  Index,
} from "typeorm";

@Entity("admin_audit_logs")
@Index(["timestamp"])
@Index(["actorId"])
export class AdminAuditLog {
  @PrimaryColumn({ type: "varchar", length: 80 })
  id: string;

  @Column({ name: "actor_id", type: "int", nullable: true })
  actorId?: number;

  @Column({ name: "actor_role", type: "varchar", length: 40, nullable: true })
  actorRole?: string;

  @Column({ name: "actor_email", type: "text", nullable: true })
  actorEmail?: string;

  @Column({ type: "text" })
  action: string;

  @Column({ name: "target_type", type: "text", nullable: true })
  targetType?: string;

  @Column({ name: "target_id", type: "text", nullable: true })
  targetId?: string;

  @Column({ type: "varchar", length: 20 })
  result: "SUCCESS" | "FAILURE" | "DENIED";

  @Column({ type: "jsonb", nullable: true })
  metadata?: Record<string, any>;

  @Column({ type: "timestamptz" })
  timestamp: Date;

  @Column({ name: "ip_address", type: "text", nullable: true })
  ipAddress?: string;
}
