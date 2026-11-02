import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("support_messages")
@Index(["ticketId", "createdAt"])
export class SupportMessage {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "ticket_id", type: "integer" })
  ticketId: number;

  @Column({ name: "sender_user_id", type: "integer" })
  senderUserId: number;

  @Column({ name: "sender_role", type: "varchar", length: 40 })
  senderRole: string;

  @Column({ type: "text" })
  body: string;

  @Column({ type: "varchar", length: 10, default: "CUSTOMER" })
  visibility: string;

  @Column({ name: "is_system", type: "boolean", default: false })
  isSystem: boolean;

  @Column({ name: "read_at", type: "timestamptz", nullable: true })
  readAt?: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
