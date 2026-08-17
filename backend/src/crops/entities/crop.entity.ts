import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";
import { CropStatus, CropSeason } from "../../common/enums/crop-status.enum";

export { CropStatus, CropSeason };

@Entity("crops")
export class Crop {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ nullable: true })
  variety?: string;

  @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
  area: number;

  @Column({ nullable: true })
  field?: string;

  @Column({ type: "enum", enum: CropSeason })
  season: CropSeason;

  @Column({ nullable: true })
  sowingDate?: string;

  @Column({ nullable: true })
  harvestDate?: string;

  @Column({ type: "enum", enum: CropStatus, default: CropStatus.GROWING })
  status: CropStatus;

  @Column({ default: 0 })
  health: number;

  @Column({ nullable: true })
  irrigationType?: string;

  @Column({ nullable: true })
  soilType?: string;

  @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
  estimatedBudget: number;

  @Column({ default: 0 })
  expectedYield: number;

  @Column({ nullable: true })
  notes?: string;

  @Column({ default: 1 })
  createdBy: number;

  @CreateDateColumn()
  createdAt: Date;

  @Column({ type: "json", nullable: true })
  activities?: any[];

  @Column({ type: "json", nullable: true })
  timeline?: any[];

  @Column({ nullable: true })
  timelineStatus?: string;

  @Column({ nullable: true })
  timelineConfirmedBy?: number;

  @Column({ nullable: true })
  timelineConfirmedAt?: string;

  @UpdateDateColumn()
  updatedAt: Date;
}
