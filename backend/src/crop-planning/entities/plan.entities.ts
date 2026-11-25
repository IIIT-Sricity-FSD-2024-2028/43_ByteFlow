import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { numericTransformer } from "../../database/column-helpers";
import { FarmSoilEstimate } from "./soil-estimate.entity";

/** Farmer records. Kept apart from the ref_* tables. */

@Entity("farm_plots")
@Index(["farmerId"])
export class FarmPlot {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "farmer_id", type: "int" })
  farmerId: number;

  @Column({ type: "text" })
  name: string;

  @Column({ type: "numeric", precision: 12, scale: 2, nullable: true, transformer: numericTransformer })
  area: number | null;

  @Column({ name: "area_unit", type: "varchar", length: 20, default: "Acres" })
  areaUnit: string;

  @Column({ name: "soil_type", type: "text", nullable: true })
  soilType: string | null;

  @Column({ type: "text", nullable: true })
  irrigation: string | null;

  @Column({ name: "is_default", type: "boolean", default: false })
  isDefault: boolean;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}

@Entity("soil_tests")
@Index(["plotId", "testedOn"])
export class SoilTest {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "plot_id", type: "int" })
  plotId: number;

  @Column({ name: "farmer_id", type: "int" })
  farmerId: number;

  @Column({ name: "tested_on", type: "varchar", length: 10 })
  testedOn: string;

  @Column({ type: "text", nullable: true })
  lab: string | null;

  @Column({ type: "text", nullable: true })
  method: string | null;

  @Column({ type: "double precision", nullable: true })
  ph: number | null;

  @Column({ name: "organic_carbon", type: "double precision", nullable: true })
  organicCarbon: number | null;

  @Column({ type: "double precision", nullable: true })
  nitrogen: number | null;

  @Column({ type: "double precision", nullable: true })
  phosphorus: number | null;

  @Column({ type: "double precision", nullable: true })
  potassium: number | null;

  /** { nitrogen: "kg/ha", ... } as written on the lab report. */
  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  units: Record<string, string>;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  micronutrients: Record<string, number>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}

export const PLAN_STATUSES = [
  "draft",
  "pending_supervisor",
  "changes_requested",
  "pending_farmer",
  "revision_requested",
  "cancellation_requested",
  "active",
  "completed",
  "cancelled",
] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

@Entity("crop_plans")
@Index(["farmerId", "status"])
@Index(["supervisorId", "status"])
export class CropPlan {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "farmer_id", type: "int" })
  farmerId: number;

  @Column({ name: "plot_id", type: "int" })
  plotId: number;

  @Column({ name: "supervisor_id", type: "int", nullable: true })
  supervisorId: number | null;

  @Column({ name: "ref_crop_id", type: "varchar", length: 60 })
  refCropId: string;

  @Column({ name: "crop_name", type: "text" })
  cropName: string;

  @Column({ type: "text", nullable: true })
  variety: string | null;

  @Column({ type: "text" })
  season: string;

  @Column({ name: "season_verified", type: "boolean", default: false })
  seasonVerified: boolean;

  @Column({ name: "sowing_date", type: "varchar", length: 10 })
  sowingDate: string;

  @Column({ type: "numeric", precision: 12, scale: 2, transformer: numericTransformer })
  area: number;

  @Column({ name: "area_unit", type: "varchar", length: 20, default: "Acres" })
  areaUnit: string;

  @Column({ type: "numeric", precision: 14, scale: 2, transformer: numericTransformer })
  budget: number;

  @Column({ type: "varchar", length: 30, default: "draft" })
  status: PlanStatus;

  /** The assessment the plan was saved with: checks, warnings, sources. */
  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  assessment: any;

  /** { warningCode: reason } for every warning the farmer chose to continue past. */
  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  overrides: Record<string, string>;

  @Column({ name: "needs_verification", type: "boolean", default: false })
  needsVerification: boolean;

  @Column({ name: "dataset_version", type: "varchar", length: 40 })
  datasetVersion: string;

  @Column({ name: "current_version_id", type: "int", nullable: true })
  currentVersionId: number | null;

  @Column({ name: "accepted_version_id", type: "int", nullable: true })
  acceptedVersionId: number | null;

  /** The crops row created when the plan becomes active, so existing pages keep working. */
  @Column({ name: "crop_id", type: "int", nullable: true })
  cropId: number | null;

  @Column({ name: "harvest_date", type: "varchar", length: 10, nullable: true })
  harvestDate: string | null;

  @Column({ name: "actual_yield", type: "double precision", nullable: true })
  actualYield: number | null;

  @Column({ name: "yield_unit", type: "varchar", length: 20, nullable: true })
  yieldUnit: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}

export interface PlanActivity {
  id: string;
  type: string;
  title: string;
  description: string;
  start: string | null;
  end: string | null;
  resources: string[];
  estimatedCost: number | null;
  actions: string[];
  basis: string;
}

/** Every timeline the plan has had. Rows are only ever inserted. */
@Entity("crop_plan_versions")
@Index(["planId", "versionNo"], { unique: true })
export class CropPlanVersion {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "plan_id", type: "int" })
  planId: number;

  @Column({ name: "version_no", type: "int" })
  versionNo: number;

  @Column({ type: "varchar", length: 20 })
  kind: "generated" | "supervisor_edit" | "supervisor_approved";

  @Column({ type: "jsonb" })
  activities: PlanActivity[];

  @Column({ name: "author_id", type: "int", nullable: true })
  authorId: number | null;

  @Column({ name: "author_role", type: "varchar", length: 30, nullable: true })
  authorRole: string | null;

  @Column({ type: "text", nullable: true })
  comment: string | null;

  @Column({ name: "dataset_version", type: "varchar", length: 40 })
  datasetVersion: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}

/** The audit trail: one row per status change or comment. */
@Entity("crop_plan_events")
@Index(["planId"])
export class CropPlanEvent {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "plan_id", type: "int" })
  planId: number;

  @Column({ name: "from_status", type: "varchar", length: 30, nullable: true })
  fromStatus: string | null;

  @Column({ name: "to_status", type: "varchar", length: 30 })
  toStatus: string;

  @Column({ type: "varchar", length: 40 })
  action: string;

  @Column({ name: "actor_id", type: "int", nullable: true })
  actorId: number | null;

  @Column({ name: "actor_role", type: "varchar", length: 30, nullable: true })
  actorRole: string | null;

  @Column({ type: "text", nullable: true })
  message: string | null;

  @Column({ name: "activity_ids", type: "jsonb", default: () => "'[]'::jsonb" })
  activityIds: string[];

  @Column({ name: "version_id", type: "int", nullable: true })
  versionId: number | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}

/** What actually happened for an activity of the accepted timeline. Planned values stay in the version. */
@Entity("crop_plan_progress")
@Index(["planId", "activityId"], { unique: true })
export class CropPlanProgress {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "plan_id", type: "int" })
  planId: number;

  @Column({ name: "activity_id", type: "varchar", length: 60 })
  activityId: string;

  @Column({ name: "actual_start", type: "varchar", length: 10, nullable: true })
  actualStart: string | null;

  @Column({ name: "actual_end", type: "varchar", length: 10, nullable: true })
  actualEnd: string | null;

  @Column({ name: "actual_cost", type: "double precision", nullable: true })
  actualCost: number | null;

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  completedAt: Date | null;

  @Column({ type: "text", nullable: true })
  note: string | null;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}

@Entity("crop_history")
@Index(["plotId"])
@Index(["farmerId"])
export class CropHistory {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "farmer_id", type: "int" })
  farmerId: number;

  @Column({ name: "plot_id", type: "int", nullable: true })
  plotId: number | null;

  /** Unique when set: a plan adds at most one history row. */
  @Column({ name: "plan_id", type: "int", nullable: true, unique: true })
  planId: number | null;

  /** Unique when set: a legacy crops row is copied at most once. */
  @Column({ name: "legacy_crop_id", type: "int", nullable: true, unique: true })
  legacyCropId: number | null;

  @Column({ name: "ref_crop_id", type: "varchar", length: 60, nullable: true })
  refCropId: string | null;

  @Column({ name: "crop_name", type: "text" })
  cropName: string;

  @Column({ type: "text", nullable: true })
  family: string | null;

  @Column({ type: "text", nullable: true })
  variety: string | null;

  @Column({ type: "text", nullable: true })
  season: string | null;

  @Column({ name: "sowing_date", type: "varchar", length: 10, nullable: true })
  sowingDate: string | null;

  @Column({ name: "harvest_date", type: "varchar", length: 10, nullable: true })
  harvestDate: string | null;

  @Column({ type: "double precision", nullable: true })
  area: number | null;

  @Column({ name: "actual_cost", type: "double precision", nullable: true })
  actualCost: number | null;

  @Column({ name: "actual_yield", type: "double precision", nullable: true })
  actualYield: number | null;

  @Column({ name: "yield_unit", type: "varchar", length: 20, nullable: true })
  yieldUnit: string | null;

  @Column({ name: "soil_test_id", type: "int", nullable: true })
  soilTestId: number | null;

  @Column({ type: "varchar", length: 20 })
  source: "plan" | "legacy";

  @Column({ type: "varchar", length: 20, default: "completed" })
  status: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}

export const PLAN_ENTITIES = [FarmPlot, SoilTest, CropPlan, CropPlanVersion, CropPlanEvent, CropPlanProgress, CropHistory, FarmSoilEstimate];
