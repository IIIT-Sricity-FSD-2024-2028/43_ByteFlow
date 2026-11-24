import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";
import { numericTransformer } from "../../database/column-helpers";

/**
 * Append-only audit trail for every rating change. Rows are never updated or
 * deleted. The unique indexes make the engine idempotent: one transaction per
 * evaluation, and one transaction per dedupe key.
 */
@Entity("rating_transactions")
export class RatingTransaction {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ name: "user_id", type: "int" })
  userId: number;

  @Column({
    name: "previous_rating",
    type: "numeric",
    precision: 12,
    scale: 2,
    transformer: numericTransformer,
  })
  previousRating: number;

  @Column({
    name: "rating_change",
    type: "numeric",
    precision: 12,
    scale: 2,
    transformer: numericTransformer,
  })
  ratingChange: number;

  @Column({
    name: "new_rating",
    type: "numeric",
    precision: 12,
    scale: 2,
    transformer: numericTransformer,
  })
  newRating: number;

  @Column({ type: "text", nullable: true })
  reason?: string;

  @Column({ name: "evaluation_id", type: "int", nullable: true })
  evaluationId?: number | null;

  @Column({ name: "dedupe_key", type: "varchar", length: 200, nullable: true })
  dedupeKey?: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
