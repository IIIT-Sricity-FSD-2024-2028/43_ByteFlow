import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import { ResourceType } from "../../common/enums/resource-type.enum";
import { numericTransformer } from "../../database/column-helpers";

export { ResourceType };

@Entity("resources")
export class Resource {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "text" })
  name: string;

  @Index()
  @Column({ type: "varchar", length: 30 })
  type: ResourceType;

  @Column({
    type: "numeric",
    precision: 12,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  quantity: number;

  @Column({ type: "varchar", length: 20, default: "units" })
  unit: string;

  @Column({
    type: "numeric",
    precision: 12,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  threshold: number;

  @Column({ type: "text", nullable: true })
  location?: string;

  @Column({ type: "text", nullable: true })
  notes?: string;

  @Column({ type: "varchar", length: 20, default: "good" })
  status: "good" | "low" | "out";

  @Column({ type: "text", nullable: true })
  brand?: string;

  @Column({ name: "target_pests", type: "text", nullable: true })
  targetPests?: string;

  @Column({ name: "suitable_crops", type: "text", nullable: true })
  suitableCrops?: string;

  @Column({ name: "mode_of_action", type: "text", nullable: true })
  modeOfAction?: string;

  @Column({ type: "text", nullable: true })
  dosage?: string;

  @Column({ name: "pre_harvest_interval", type: "text", nullable: true })
  preHarvestInterval?: string;

  @Column({ name: "residual_effect", type: "text", nullable: true })
  residualEffect?: string;

  @Column({ name: "nutrient_content", type: "text", nullable: true })
  nutrientContent?: string;

  @Column({ name: "application_method", type: "text", nullable: true })
  applicationMethod?: string;

  @Column({ type: "text", nullable: true })
  timing?: string;

  @Column({ name: "crops_stage", type: "text", nullable: true })
  cropsStage?: string;

  @Column({
    type: "numeric",
    precision: 6,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  effectiveness?: number;

  @Column({ name: "created_by", type: "int", nullable: true })
  createdBy?: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
