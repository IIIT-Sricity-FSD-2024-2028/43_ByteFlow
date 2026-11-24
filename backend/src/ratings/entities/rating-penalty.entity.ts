import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import { numericTransformer } from "../../database/column-helpers";
import { PenaltyPaymentStatus, PenaltyStatus } from "./rating.enums";

export interface PenaltyNote {
  at: string;
  by?: number;
  note: string;
}

/**
 * Recorded penalty assessment. This table never moves money; payment_status is
 * a record for an authorized payment workflow to act on. One row per threshold
 * event is enforced by the unique index on threshold_event_key.
 */
@Entity("rating_penalties")
@Index("UQ_rating_penalty_event", ["thresholdEventKey"], {
  unique: true,
  where: '"threshold_event_key" IS NOT NULL',
})
export class RatingPenalty {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ name: "user_id", type: "int" })
  userId: number;

  @Column({
    type: "numeric",
    precision: 12,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  amount: number;

  @Column({ type: "text", nullable: true })
  reason?: string;

  @Column({
    name: "rating_at_penalty",
    type: "numeric",
    precision: 12,
    scale: 2,
    transformer: numericTransformer,
  })
  ratingAtPenalty: number;

  @Column({ type: "varchar", length: 20, default: PenaltyStatus.ASSESSED })
  status: PenaltyStatus;

  @Column({
    name: "payment_status",
    type: "varchar",
    length: 20,
    default: PenaltyPaymentStatus.UNPAID,
  })
  paymentStatus: PenaltyPaymentStatus;

  @Column({
    name: "threshold_event_key",
    type: "varchar",
    length: 200,
    nullable: true,
  })
  thresholdEventKey?: string | null;

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  notes: PenaltyNote[];

  @Column({ name: "resolved_by", type: "int", nullable: true })
  resolvedBy?: number | null;

  @Column({ name: "resolved_at", type: "timestamptz", nullable: true })
  resolvedAt?: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
