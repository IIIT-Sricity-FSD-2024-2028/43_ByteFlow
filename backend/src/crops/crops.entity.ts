// A farmer's land, plans and records. Reference data lives in logic/reference-data.ts.
import { Column, CreateDateColumn, Entity, PrimaryColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { numeric } from '../common/place.entity';
import type { TimelineActivity } from './logic/timeline';
import type { PlanStatus } from './logic/transitions';

const num = (name: string) => ({ name, type: 'numeric' as const, precision: 12, scale: 2, nullable: true, transformer: numeric });
const opt = (name: string, length = 120) => ({ name, type: 'varchar' as const, length, nullable: true });

@Entity('farm_plots')
export class Plot {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'farmer_id', type: 'int' }) farmerId: number;
  @Column({ type: 'varchar', length: 80 }) name: string;
  // Null on the main plot: it is the whole registered landholding.
  @Column(num('area')) area: number | null;
  @Column({ name: 'area_unit', type: 'varchar', length: 12 }) areaUnit: string;
  @Column(opt('soil_type', 40)) soilType: string | null;
  @Column(opt('irrigation', 40)) irrigation: string | null;
  @Column({ name: 'is_default', type: 'boolean', default: false }) isDefault: boolean;
}

@Entity('soil_tests')
export class SoilTest {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'plot_id', type: 'int' }) plotId: number;
  @Column({ name: 'farmer_id', type: 'int' }) farmerId: number;
  @Column({ name: 'tested_on', type: 'date' }) testedOn: string;
  @Column(opt('lab')) lab: string | null;
  @Column(num('ph')) ph: number | null;
  @Column(num('organic_carbon')) organicCarbon: number | null;
  @Column(num('nitrogen')) nitrogen: number | null;
  @Column(num('phosphorus')) phosphorus: number | null;
  @Column(num('potassium')) potassium: number | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

/** SoilGrids estimate for the farm's position; one per farmer, used when a plot has no test. */
@Entity('farm_soil_estimates')
export class SoilEstimate {
  @PrimaryColumn({ name: 'farmer_id', type: 'int' }) farmerId: number;
  @Column({ type: 'varchar', length: 30 }) position: string;
  @Column({ type: 'varchar', length: 10 }) status: string;
  @Column(num('ph')) ph: number | null;
  @Column(num('organic_carbon')) organicCarbon: number | null;
  @Column(num('total_nitrogen')) totalNitrogen: number | null;
  @Column({ name: 'fetched_at', type: 'timestamptz' }) fetchedAt: Date;
}

@Entity('crop_plans')
export class CropPlan {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'farmer_id', type: 'int' }) farmerId: number;
  @Column({ name: 'plot_id', type: 'int' }) plotId: number;
  @Column({ name: 'supervisor_id', type: 'int', nullable: true }) supervisorId: number | null;
  @Column({ name: 'ref_crop_id', type: 'varchar', length: 60 }) refCropId: string;
  @Column({ name: 'crop_name', type: 'varchar', length: 80 }) cropName: string;
  @Column(opt('variety')) variety: string | null;
  @Column({ type: 'varchar', length: 30 }) season: string;
  @Column({ name: 'sowing_date', type: 'date' }) sowingDate: string;
  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numeric }) area: number;
  @Column({ name: 'area_unit', type: 'varchar', length: 12 }) areaUnit: string;
  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numeric }) budget: number;
  @Column({ type: 'varchar', length: 30 }) status: PlanStatus;
  @Column({ type: 'jsonb' }) assessment: Record<string, any>;
  @Column({ type: 'jsonb', default: {} }) overrides: Record<string, string>;
  @Column({ name: 'needs_verification', type: 'boolean', default: false }) needsVerification: boolean;
  @Column({ name: 'current_version_id', type: 'int', nullable: true }) currentVersionId: number | null;
  // The timeline in force. A newer current version is only a proposal until the farmer accepts it.
  @Column({ name: 'accepted_version_id', type: 'int', nullable: true }) acceptedVersionId: number | null;
  @Column({ name: 'harvest_date', type: 'date', nullable: true }) harvestDate: string | null;
  @Column(num('actual_yield')) actualYield: number | null;
  @Column(opt('yield_unit', 20)) yieldUnit: string | null;
  @Column({ name: 'dataset_version', type: 'varchar', length: 40 }) datasetVersion: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}

/** Rows are only ever added. */
@Entity('crop_plan_versions')
export class PlanVersion {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'plan_id', type: 'int' }) planId: number;
  @Column({ name: 'version_no', type: 'int' }) versionNo: number;
  @Column({ type: 'varchar', length: 20 }) kind: string;
  @Column({ type: 'jsonb' }) activities: TimelineActivity[];
  @Column({ name: 'author_role', type: 'varchar', length: 20 }) authorRole: string;
  @Column(opt('comment', 2000)) comment: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('crop_plan_events')
export class PlanEvent {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'plan_id', type: 'int' }) planId: number;
  @Column({ name: 'to_status', type: 'varchar', length: 30 }) toStatus: string;
  @Column({ type: 'varchar', length: 30 }) action: string;
  @Column({ name: 'actor_role', type: 'varchar', length: 20 }) actorRole: string;
  @Column(opt('message', 2000)) message: string | null;
  @Column({ name: 'activity_ids', type: 'jsonb', default: [] }) activityIds: string[];
  @Column({ name: 'version_id', type: 'int', nullable: true }) versionId: number | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

/** What actually happened, kept apart from the plan. */
@Entity('crop_plan_progress')
export class Progress {
  @PrimaryColumn({ name: 'plan_id', type: 'int' }) planId: number;
  @PrimaryColumn({ name: 'activity_id', type: 'varchar', length: 60 }) activityId: string;
  @Column({ name: 'actual_start', type: 'date', nullable: true }) actualStart: string | null;
  @Column({ name: 'actual_end', type: 'date', nullable: true }) actualEnd: string | null;
  @Column(num('actual_cost')) actualCost: number | null;
  @Column(opt('note', 500)) note: string | null;
  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true }) completedAt: Date | null;
}

@Entity('crop_history')
export class CropHistory {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'farmer_id', type: 'int' }) farmerId: number;
  @Column({ name: 'plot_id', type: 'int' }) plotId: number;
  @Column({ name: 'plan_id', type: 'int' }) planId: number;
  @Column({ name: 'crop_name', type: 'varchar', length: 80 }) cropName: string;
  @Column(opt('family', 60)) family: string | null;
  @Column(opt('variety')) variety: string | null;
  @Column({ type: 'varchar', length: 30 }) season: string;
  @Column({ name: 'sowing_date', type: 'date' }) sowingDate: string;
  @Column({ name: 'harvest_date', type: 'date' }) harvestDate: string;
  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numeric }) area: number;
  @Column({ name: 'area_unit', type: 'varchar', length: 12 }) areaUnit: string;
  @Column(num('actual_cost')) actualCost: number | null;
  @Column(num('actual_yield')) actualYield: number | null;
  @Column(opt('yield_unit', 20)) yieldUnit: string | null;
}

@Entity('weather_warnings')
export class WeatherWarning {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'farmer_id', type: 'int' }) farmerId: number;
  @Column({ name: 'supervisor_id', type: 'int' }) supervisorId: number;
  @Column({ name: 'supervisor_name', type: 'varchar', length: 120 }) supervisorName: string;
  @Column({ name: 'hazard_type', type: 'varchar', length: 30 }) hazardType: string;
  @Column({ type: 'varchar', length: 10 }) severity: string;
  @Column({ type: 'varchar', length: 140 }) title: string;
  @Column({ type: 'varchar', length: 1000 }) message: string;
  @Column({ name: 'valid_until', type: 'timestamptz' }) validUntil: Date;
  @Column({ name: 'acknowledged_at', type: 'timestamptz', nullable: true }) acknowledgedAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

/** In-app notices. The dedupe key stops the same event being reported twice. */
@Entity('notifications')
export class Notice {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'user_id', type: 'int' }) userId: number;
  @Column({ type: 'varchar', length: 200 }) title: string;
  @Column({ type: 'varchar', length: 1000 }) body: string;
  @Column({ type: 'varchar', length: 200 }) link: string;
  @Column(opt('dedupe_key', 200)) dedupeKey: string | null;
  @Column({ name: 'read_at', type: 'timestamptz', nullable: true }) readAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
