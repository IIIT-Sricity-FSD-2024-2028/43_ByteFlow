import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("support_tickets")
@Index(["customerUserId", "status"])
@Index(["assignedAgentId", "status"])
@Index(["status", "priority", "createdAt"])
export class SupportTicket {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column({ name: "ticket_number", type: "varchar", length: 32 })
  ticketNumber: string;

  @Column({ name: "customer_user_id", type: "integer" })
  customerUserId: number;

  @Column({ name: "customer_role", type: "varchar", length: 40 })
  customerRole: string;

  @Column({ type: "varchar", length: 200 })
  subject: string;

  @Column({ type: "text" })
  description: string;

  @Column({ name: "category_id", type: "integer" })
  categoryId: number;

  @Column({ type: "varchar", length: 10 })
  priority: string;

  @Column({ type: "varchar", length: 24 })
  status: string;

  @Index()
  @Column({ name: "assigned_agent_id", type: "integer", nullable: true })
  assignedAgentId?: number | null;

  @Column({ name: "first_response_at", type: "timestamptz", nullable: true })
  firstResponseAt?: Date | null;

  @Column({ name: "resolved_at", type: "timestamptz", nullable: true })
  resolvedAt?: Date | null;

  @Column({ name: "closed_at", type: "timestamptz", nullable: true })
  closedAt?: Date | null;

  @Column({
    name: "first_response_due_at",
    type: "timestamptz",
    nullable: true,
  })
  firstResponseDueAt?: Date | null;

  @Column({ name: "sla_due_at", type: "timestamptz", nullable: true })
  slaDueAt?: Date | null;

  @Column({ name: "first_response_breached", type: "boolean", default: false })
  firstResponseBreached: boolean;

  @Column({ name: "resolution_breached", type: "boolean", default: false })
  resolutionBreached: boolean;

  @Column({ name: "escalated_at", type: "timestamptz", nullable: true })
  escalatedAt?: Date | null;

  @Column({ name: "reopen_count", type: "integer", default: 0 })
  reopenCount: number;

  @Column({
    name: "last_customer_message_at",
    type: "timestamptz",
    nullable: true,
  })
  lastCustomerMessageAt?: Date | null;

  @Column({
    name: "last_agent_message_at",
    type: "timestamptz",
    nullable: true,
  })
  lastAgentMessageAt?: Date | null;

  @Index()
  @Column({ name: "last_activity_at", type: "timestamptz", default: () => "now()" })
  lastActivityAt: Date;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
