import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";

@Entity("notifications")
@Index(["userId", "read", "createdAt"])
export class Notification {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "user_id", type: "int" })
  userId: number;

  @Column({ type: "varchar", length: 50, nullable: true })
  type?: string;

  @Column({ type: "text" })
  title: string;

  @Column({ type: "text", nullable: true })
  body?: string;

  @Column({ type: "text", nullable: true })
  link?: string;

  /** Idempotency key: prevents duplicate notifications on retries. */
  @Column({ name: "dedupe_key", type: "varchar", length: 200, nullable: true })
  dedupeKey?: string | null;

  @Column({ type: "boolean", default: false })
  read: boolean;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
