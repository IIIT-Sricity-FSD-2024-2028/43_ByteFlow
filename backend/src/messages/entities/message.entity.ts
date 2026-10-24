import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";

@Entity("messages")
@Index(["senderId", "receiverId", "createdAt"])
export class Message {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "sender_id", type: "int" })
  senderId: number;

  @Column({ name: "receiver_id", type: "int" })
  receiverId: number;

  @Column({ type: "text" })
  content: string;

  @Column({ type: "timestamptz" })
  timestamp: Date;

  @Column({ name: "is_read", type: "boolean", default: false })
  isRead?: boolean;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
