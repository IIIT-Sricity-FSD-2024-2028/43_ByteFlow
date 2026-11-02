import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from "typeorm";

@Entity("support_ticket_history")
@Index(["ticketId", "createdAt"])
export class SupportTicketHistory {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "ticket_id", type: "integer" })
  ticketId: number;

  @Column({ name: "actor_user_id", type: "integer", nullable: true })
  actorUserId?: number | null;

  @Column({ name: "actor_role", type: "varchar", length: 40, nullable: true })
  actorRole?: string | null;

  @Column({ name: "event_type", type: "varchar", length: 60 })
  eventType: string;

  @Column({ name: "old_value", type: "text", nullable: true })
  oldValue?: string | null;

  @Column({ name: "new_value", type: "text", nullable: true })
  newValue?: string | null;

  @Column({ type: "text", nullable: true })
  description?: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
