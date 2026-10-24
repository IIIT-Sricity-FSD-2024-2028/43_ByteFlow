import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

export enum SuggestionStatus {
  PENDING = "pending",
  ADDRESSED = "addressed",
  CLOSED = "closed",
}

@Entity("suggestions")
@Index(["farmerId"])
@Index(["supervisorId"])
export class Suggestion {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "farmer_id", type: "int" })
  farmerId: number;

  @Column({ name: "farmer_name", type: "text" })
  farmerName: string;

  @Column({ name: "supervisor_id", type: "int" })
  supervisorId: number;

  @Column({ type: "text" })
  message: string;

  @Column({ type: "text", nullable: true })
  subject?: string;

  @Column({ type: "varchar", length: 20, default: SuggestionStatus.PENDING })
  status: SuggestionStatus;

  @Column({ name: "response_note", type: "text", nullable: true })
  responseNote?: string;

  @Column({ name: "responded_by", type: "int", nullable: true })
  respondedBy?: number;

  @Column({ name: "responded_at", type: "timestamptz", nullable: true })
  respondedAt?: Date;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
