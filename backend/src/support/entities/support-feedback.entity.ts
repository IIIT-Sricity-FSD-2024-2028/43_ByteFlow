import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("support_feedback")
export class SupportFeedback {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "ticket_id", type: "integer", unique: true })
  ticketId: number;

  @Column({ name: "customer_user_id", type: "integer" })
  customerUserId: number;

  @Column({ type: "integer" })
  rating: number;

  @Column({ type: "text", nullable: true })
  feedback?: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
