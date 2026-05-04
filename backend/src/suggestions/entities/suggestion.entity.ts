import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";

export enum SuggestionStatus {
  PENDING = "pending",
  ADDRESSED = "addressed",
  CLOSED = "closed",
}

@Entity("suggestions")
export class Suggestion {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  farmerId: number;

  @Column()
  farmerName: string;

  @Column()
  supervisorId: number;

  @Column({ type: "text" })
  message: string;

  @Column({ nullable: true })
  subject?: string;

  @Column({
    type: "enum",
    enum: SuggestionStatus,
    default: SuggestionStatus.PENDING,
  })
  status: SuggestionStatus;

  @Column({ nullable: true })
  responseNote?: string;

  @Column({ nullable: true })
  respondedBy?: number;

  @Column({ nullable: true })
  respondedAt?: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
