import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";

export enum InspectionStatus {
  DRAFT = "draft",
  SUBMITTED = "submitted",
  COMPLETED = "completed",
}

@Entity("inspections")
export class Inspection {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  farmName: string;

  @Column()
  farmId: string;

  @Column()
  inspectionDate: string;

  @Column({ nullable: true })
  inspectorName?: string;

  @Column({ type: "int", default: 0 })
  score: number;

  @Column({
    type: "enum",
    enum: InspectionStatus,
    default: InspectionStatus.DRAFT,
  })
  status: InspectionStatus;

  @Column({ nullable: true })
  weather?: string;

  @Column({ nullable: true })
  inspectionType?: string;

  @Column({ type: "simple-array", nullable: true })
  complianceItems: string[];

  @Column({ type: "text", nullable: true })
  observations?: string;

  @Column({ type: "text", nullable: true })
  recommendations?: string;

  @Column({ default: "no" })
  followUpRequired: string;

  @Column({ nullable: true })
  followUpDate?: string;

  @Column({ nullable: true })
  priority?: string;

  @Column({ nullable: true })
  submittedAt?: string;

  @Column({ nullable: true })
  createdBy?: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
