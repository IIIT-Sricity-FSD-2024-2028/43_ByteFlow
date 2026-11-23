import { Column, Entity, PrimaryColumn, PrimaryGeneratedColumn } from "typeorm";

/** Reference data: shared by every farmer, replaced as a whole when the dataset version changes. */

@Entity("ref_dataset")
export class RefDataset {
  @PrimaryColumn({ type: "varchar", length: 40 })
  version: string;

  @Column({ name: "loaded_at", type: "timestamptz", default: () => "now()" })
  loadedAt: Date;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  counts: Record<string, number>;
}

@Entity("ref_crops")
export class RefCrop {
  @PrimaryColumn({ type: "varchar", length: 60 })
  id: string;

  @Column({ type: "text" })
  name: string;

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  aliases: string[];

  @Column({ type: "text", nullable: true })
  family: string | null;

  @Column({ name: "nitrogen_fixing", type: "boolean", nullable: true })
  nitrogenFixing: boolean | null;

  @Column({ name: "duration_min", type: "int", nullable: true })
  durationMin: number | null;

  @Column({ name: "duration_max", type: "int", nullable: true })
  durationMax: number | null;

  @Column({ name: "water_need_min", type: "int", nullable: true })
  waterNeedMin: number | null;

  @Column({ name: "water_need_max", type: "int", nullable: true })
  waterNeedMax: number | null;

  @Column({ name: "drought_sensitivity", type: "text", nullable: true })
  droughtSensitivity: string | null;

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  stages: Array<{ total: number; initial: number; development: number; mid: number; late: number }>;

  @Column({ name: "fao_name", type: "text", nullable: true })
  faoName: string | null;

  @Column({ type: "text", nullable: true })
  notes: string | null;

  /** [{ field, title, url }] for every sourced field. */
  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  sources: Array<{ field: string; title: string; url: string }>;

  @Column({ name: "dataset_version", type: "varchar", length: 40 })
  datasetVersion: string;
}

@Entity("ref_crop_calendars")
export class RefCropCalendar {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "crop_id", type: "varchar", length: 60 })
  cropId: string;

  @Column({ type: "varchar", length: 20 })
  level: "district" | "zone" | "state" | "national";

  @Column({ type: "text", nullable: true })
  state: string | null;

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  districts: string[];

  @Column({ name: "exclude_districts", type: "jsonb", default: () => "'[]'::jsonb" })
  excludeDistricts: string[];

  @Column({ type: "text" })
  season: string;

  @Column({ name: "sow_start", type: "varchar", length: 5 })
  sowStart: string;

  @Column({ name: "sow_end", type: "varchar", length: 5 })
  sowEnd: string;

  @Column({ name: "duration_text", type: "text", nullable: true })
  durationText: string | null;

  @Column({ name: "water_regime", type: "varchar", length: 20, nullable: true })
  waterRegime: "irrigated" | "rainfed" | null;

  @Column({ type: "text", nullable: true })
  variety: string | null;

  @Column({ type: "boolean", default: false })
  provisional: boolean;

  @Column({ type: "text", nullable: true })
  note: string | null;

  @Column({ name: "source_title", type: "text" })
  sourceTitle: string;

  @Column({ name: "source_url", type: "text" })
  sourceUrl: string;

  @Column({ name: "verified_on", type: "varchar", length: 10 })
  verifiedOn: string;

  @Column({ name: "dataset_version", type: "varchar", length: 40 })
  datasetVersion: string;
}

@Entity("ref_rotation_rules")
export class RefRotationRule {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "varchar", length: 30 })
  kind: "same_family" | "after_legume";

  @Column({ type: "text", nullable: true })
  family: string | null;

  @Column({ type: "varchar", length: 20 })
  effect: "caution" | "good";

  @Column({ name: "min_gap_years", type: "int", nullable: true })
  minGapYears: number | null;

  @Column({ type: "text" })
  reason: string;

  @Column({ type: "boolean", default: false })
  provisional: boolean;

  @Column({ name: "source_title", type: "text" })
  sourceTitle: string;

  @Column({ name: "source_url", type: "text" })
  sourceUrl: string;

  @Column({ name: "dataset_version", type: "varchar", length: 40 })
  datasetVersion: string;
}

@Entity("ref_soil_ranges")
export class RefSoilRange {
  @PrimaryColumn({ type: "varchar", length: 30 })
  parameter: string;

  @Column({ type: "text" })
  unit: string;

  @Column({ name: "low_below", type: "double precision", nullable: true })
  lowBelow: number | null;

  @Column({ name: "high_above", type: "double precision", nullable: true })
  highAbove: number | null;

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  classes: Array<{ label: string; min: number | null; max: number | null }>;

  @Column({ type: "text", nullable: true })
  note: string | null;

  @Column({ name: "source_title", type: "text" })
  sourceTitle: string;

  @Column({ name: "source_url", type: "text" })
  sourceUrl: string;

  @Column({ name: "dataset_version", type: "varchar", length: 40 })
  datasetVersion: string;
}

/** Per-hectare cultivation cost. Empty until a sourced cost dataset is imported. */
@Entity("ref_cultivation_costs")
export class RefCultivationCost {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "crop_id", type: "varchar", length: 60 })
  cropId: string;

  @Column({ type: "text", nullable: true })
  state: string | null;

  @Column({ name: "cost_year", type: "varchar", length: 20 })
  costYear: string;

  @Column({ name: "per_hectare", type: "double precision" })
  perHectare: number;

  /** { seed, landPreparation, fertilizer, irrigation, labour, cropProtection, harvesting, other } per hectare, when published. */
  @Column({ type: "jsonb", nullable: true })
  components: Record<string, number> | null;

  @Column({ name: "source_title", type: "text" })
  sourceTitle: string;

  @Column({ name: "source_url", type: "text" })
  sourceUrl: string;

  @Column({ name: "dataset_version", type: "varchar", length: 40 })
  datasetVersion: string;
}

export const REFERENCE_ENTITIES = [RefDataset, RefCrop, RefCropCalendar, RefRotationRule, RefSoilRange, RefCultivationCost];
