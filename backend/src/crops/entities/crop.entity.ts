import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import { CropStatus, CropSeason } from "../../common/enums/crop-status.enum";
import { numericTransformer } from "../../database/column-helpers";

export { CropStatus, CropSeason };

@Entity("crops")
export class Crop {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "text" })
  name: string;

  @Column({ type: "text", nullable: true })
  variety?: string;

  @Column({
    type: "numeric",
    precision: 12,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  area: number;

  @Column({ type: "text", nullable: true })
  field?: string;

  @Column({ type: "varchar", length: 60, nullable: true })
  season?: CropSeason | string;

  @Column({ name: "sowing_date", type: "varchar", length: 30, nullable: true })
  sowingDate?: string;

  @Column({ name: "harvest_date", type: "varchar", length: 30, nullable: true })
  harvestDate?: string;

  @Index()
  @Column({ type: "varchar", length: 30, default: CropStatus.GROWING })
  status: CropStatus;

  @Column({ type: "int", default: 0 })
  health: number;

  @Column({ name: "irrigation_type", type: "text", nullable: true })
  irrigationType?: string;

  @Column({ name: "soil_type", type: "text", nullable: true })
  soilType?: string;

  @Column({
    name: "estimated_budget",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  estimatedBudget: number;

  @Column({
    name: "expected_yield",
    type: "numeric",
    precision: 12,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  expectedYield: number;

  @Column({ type: "text", nullable: true })
  notes?: string;

  @Index()
  @Column({ name: "created_by", type: "int", default: 1 })
  createdBy: number;

  @Index()
  @Column({ name: "assigned_supervisor_id", type: "int", nullable: true })
  assignedSupervisorId?: number;

  @Column({ type: "jsonb", nullable: true })
  activities?: any[];

  @Column({ type: "jsonb", nullable: true })
  timeline?: any[];

  @Column({ name: "timeline_status", type: "varchar", length: 30, nullable: true })
  timelineStatus?: string;

  @Column({ name: "timeline_confirmed_by", type: "int", nullable: true })
  timelineConfirmedBy?: number;

  @Column({ name: "timeline_confirmed_at", type: "varchar", length: 40, nullable: true })
  timelineConfirmedAt?: string;

  /** Set when the crop was created from an accepted crop plan. */
  @Column({ name: "plan_id", type: "int", nullable: true })
  planId?: number | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
