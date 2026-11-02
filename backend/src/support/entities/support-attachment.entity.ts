import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from "typeorm";

@Entity("support_attachments")
@Index(["ticketId"])
@Index(["messageId"])
export class SupportAttachment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "ticket_id", type: "integer" })
  ticketId: number;

  @Column({ name: "message_id", type: "integer", nullable: true })
  messageId?: number | null;

  @Column({ name: "uploader_user_id", type: "integer" })
  uploaderUserId: number;

  @Column({ name: "original_filename", type: "text" })
  originalFilename: string;

  @Column({ name: "storage_key", type: "text", unique: true })
  storageKey: string;

  @Column({ name: "mime_type", type: "varchar", length: 120 })
  mimeType: string;

  @Column({ name: "file_size", type: "integer" })
  fileSize: number;

  @Column({ type: "varchar", length: 10, default: "CUSTOMER" })
  visibility: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
