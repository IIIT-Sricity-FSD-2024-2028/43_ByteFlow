import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import { numericTransformer } from "../../database/column-helpers";

/**
 * One rating profile per rated user (Farmer / Supervisor / Worker).
 * Keyed to users.id because all application identities live in the users table.
 * The unique index on user_id is created by the ratings migration.
 */
@Entity("user_rating_profiles")
@Index("UQ_rating_profiles_user", ["userId"], { unique: true })
export class RatingProfile {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "user_id", type: "int" })
  userId: number;

  @Index()
  @Column({ type: "varchar", length: 40 })
  role: string;

  @Index()
  @Column({
    name: "rating_score",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: 1000,
    transformer: numericTransformer,
  })
  ratingScore: number;

  @Column({
    name: "initial_score",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: 1000,
    transformer: numericTransformer,
  })
  initialScore: number;

  @Column({ name: "total_ratings", type: "int", default: 0 })
  totalRatings: number;

  @Column({
    name: "average_evaluation_score",
    type: "numeric",
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  averageEvaluationScore?: number | null;

  @Column({ name: "total_penalties", type: "int", default: 0 })
  totalPenalties: number;

  @Column({ name: "total_warnings", type: "int", default: 0 })
  totalWarnings: number;

  /** True while the profile is under the warning threshold; re-armed on recovery. */
  @Column({ name: "warning_active", type: "boolean", default: false })
  warningActive: boolean;

  /** True while the profile is under the severe threshold; re-armed on recovery. */
  @Column({ name: "severe_warning_active", type: "boolean", default: false })
  severeWarningActive: boolean;

  @Column({ name: "last_rating_update", type: "timestamptz", nullable: true })
  lastRatingUpdate?: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
