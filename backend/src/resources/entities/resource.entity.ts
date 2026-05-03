import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";
import { ResourceType } from "../../common/enums/resource-type.enum";

export { ResourceType };

@Entity("resources")
export class Resource {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ type: "enum", enum: ResourceType })
  type: ResourceType;

  @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
  quantity: number;

  @Column({ default: "units" })
  unit: string;

  @Column({ default: 0 })
  threshold: number;

  @Column({ nullable: true })
  location?: string;

  @Column({ nullable: true })
  notes?: string;

  @Column({ default: "good" })
  status: "good" | "low" | "out";

  @Column({ nullable: true })
  brand?: string;

  @Column({ nullable: true })
  targetPests?: string;

  @Column({ nullable: true })
  suitableCrops?: string;

  @Column({ nullable: true })
  modeOfAction?: string;

  @Column({ nullable: true })
  dosage?: string;

  @Column({ nullable: true })
  preHarvestInterval?: string;

  @Column({ nullable: true })
  residualEffect?: string;

  @Column({ nullable: true })
  nutrientContent?: string;

  @Column({ nullable: true })
  applicationMethod?: string;

  @Column({ nullable: true })
  timing?: string;

  @Column({ nullable: true })
  cropsStage?: string;

  @Column({ nullable: true })
  effectiveness?: number;

  @Column({ nullable: true })
  createdBy?: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
