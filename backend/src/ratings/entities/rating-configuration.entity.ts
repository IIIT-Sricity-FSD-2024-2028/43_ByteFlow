import {
  Entity,
  Column,
  PrimaryColumn,
  UpdateDateColumn,
  CreateDateColumn,
} from "typeorm";
import { numericTransformer } from "../../database/column-helpers";
import {
  DEFAULT_RATING_CONFIG,
  RatingConfigValues,
  RatingNotificationTemplates,
} from "../ratings.config";
import {
  DEFAULT_RATING_PARAMETERS,
  RatingParameterMap,
} from "../rating-parameters";

/**
 * Singleton configuration row (id = 1). Mirrors the support_settings pattern.
 * The rating engine reads this row; administrators may update it.
 */
@Entity("rating_configuration")
export class RatingConfiguration {
  @PrimaryColumn({ type: "integer", default: 1 })
  id: number;

  @Column({
    name: "initial_rating",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: DEFAULT_RATING_CONFIG.initialRating,
    transformer: numericTransformer,
  })
  initialRating: number;

  @Column({
    name: "min_rating",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: DEFAULT_RATING_CONFIG.minRating,
    transformer: numericTransformer,
  })
  minRating: number;

  @Column({
    name: "max_rating",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: DEFAULT_RATING_CONFIG.maxRating,
    transformer: numericTransformer,
  })
  maxRating: number;

  @Column({
    name: "warning_threshold",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: DEFAULT_RATING_CONFIG.warningThreshold,
    transformer: numericTransformer,
  })
  warningThreshold: number;

  @Column({
    name: "severe_threshold",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: DEFAULT_RATING_CONFIG.severeThreshold,
    transformer: numericTransformer,
  })
  severeThreshold: number;

  @Column({
    name: "supervisor_penalty_amount",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: DEFAULT_RATING_CONFIG.supervisorPenaltyAmount,
    transformer: numericTransformer,
  })
  supervisorPenaltyAmount: number;

  @Column({
    name: "farmer_penalty_amount",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: DEFAULT_RATING_CONFIG.farmerPenaltyAmount,
    transformer: numericTransformer,
  })
  farmerPenaltyAmount: number;

  @Column({
    name: "worker_penalty_amount",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: DEFAULT_RATING_CONFIG.workerPenaltyAmount,
    transformer: numericTransformer,
  })
  workerPenaltyAmount: number;

  @Column({ name: "penalty_enabled", type: "boolean", default: true })
  penaltyEnabled: boolean;

  @Column({
    name: "recent_weight",
    type: "numeric",
    precision: 5,
    scale: 4,
    default: DEFAULT_RATING_CONFIG.recentWeight,
    transformer: numericTransformer,
  })
  recentWeight: number;

  @Column({
    name: "notification_templates",
    type: "jsonb",
    default: () => "'{}'::jsonb",
  })
  notificationTemplates: RatingNotificationTemplates;

  @Column({
    name: "parameter_definitions",
    type: "jsonb",
    default: () => "'{}'::jsonb",
  })
  parameterDefinitions: RatingParameterMap;

  @Column({ name: "updated_by", type: "int", nullable: true })
  updatedBy?: number | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  toValues(): RatingConfigValues {
    return {
      initialRating: Number(this.initialRating),
      minRating: Number(this.minRating),
      maxRating: Number(this.maxRating),
      warningThreshold: Number(this.warningThreshold),
      severeThreshold: Number(this.severeThreshold),
      supervisorPenaltyAmount: Number(this.supervisorPenaltyAmount),
      farmerPenaltyAmount: Number(this.farmerPenaltyAmount),
      workerPenaltyAmount: Number(this.workerPenaltyAmount),
      penaltyEnabled: Boolean(this.penaltyEnabled),
      recentWeight: Number(this.recentWeight),
      notificationTemplates:
        this.notificationTemplates || DEFAULT_RATING_CONFIG.notificationTemplates,
      parameterDefinitions:
        this.parameterDefinitions || DEFAULT_RATING_CONFIG.parameterDefinitions,
    };
  }
}
