import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Check,
} from "typeorm";
import { numericTransformer } from "../../database/column-helpers";
import { EvaluationStatus, RatingEvaluationType } from "./rating.enums";

export interface RatingParameterScore {
  key: string;
  label?: string;
  score: number;
}

/**
 * A single submitted evaluation from one user to another.
 * Exactly one of inspection_id / task_id identifies the triggering work item.
 * Duplicate submissions are blocked by the partial unique indexes created in
 * the ratings migration (one per evaluator + type + inspection, and per task).
 */
@Entity("rating_evaluations")
@Check("CHK_rating_eval_not_self", '"evaluator_id" <> "evaluated_user_id"')
@Check(
  "CHK_rating_eval_target",
  '"inspection_id" IS NOT NULL OR "task_id" IS NOT NULL',
)
@Check(
  "CHK_rating_eval_score",
  '"average_score" IS NULL OR ("average_score" >= 1 AND "average_score" <= 10)',
)
@Index("UQ_rating_eval_inspection", ["evaluatorId", "evaluationType", "inspectionId"], {
  unique: true,
  where: '"inspection_id" IS NOT NULL',
})
@Index("UQ_rating_eval_task", ["evaluatorId", "evaluationType", "taskId"], {
  unique: true,
  where: '"task_id" IS NOT NULL',
})
export class RatingEvaluation {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ name: "evaluator_id", type: "int" })
  evaluatorId: number;

  @Index()
  @Column({ name: "evaluated_user_id", type: "int" })
  evaluatedUserId: number;

  @Column({ name: "evaluator_role", type: "varchar", length: 40 })
  evaluatorRole: string;

  @Column({ name: "evaluated_user_role", type: "varchar", length: 40 })
  evaluatedUserRole: string;

  @Index()
  @Column({ name: "evaluation_type", type: "varchar", length: 40 })
  evaluationType: RatingEvaluationType;

  @Column({ name: "inspection_id", type: "int", nullable: true })
  inspectionId?: number | null;

  @Column({ name: "task_id", type: "int", nullable: true })
  taskId?: number | null;

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  parameters: RatingParameterScore[];

  @Column({ name: "parameter_count", type: "int", default: 0 })
  parameterCount: number;

  @Column({
    name: "average_score",
    type: "numeric",
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  averageScore?: number | null;

  @Column({
    name: "overall_score",
    type: "numeric",
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  overallScore?: number | null;

  @Column({ type: "varchar", length: 20, default: EvaluationStatus.SUBMITTED })
  status: EvaluationStatus;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
