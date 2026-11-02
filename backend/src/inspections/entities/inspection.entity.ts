import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

export enum InspectionStatus {
  DRAFT = "draft",
  SUBMITTED = "submitted",
  COMPLETED = "completed",
}

export interface InspectionAttachment {
  url: string;
  filename?: string;
  originalName: string;
  mimetype: string;
  size: number;
  uploadedBy: number;
  uploadedAt: string;
}

@Entity("inspections")
@Index(["farmerId", "inspectionDate"])
@Index("UQ_inspections_inspection_request", ["inspectionRequestId"], {
  unique: true,
  where: '"inspection_request_id" IS NOT NULL',
})
export class Inspection {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "farm_name", type: "text", nullable: true })
  farmName?: string;

  @Column({ name: "farm_id", type: "text", nullable: true })
  farmId?: string;

  @Index()
  @Column({ name: "farmer_id", type: "int", nullable: true })
  farmerId?: number;

  @Column({ name: "inspection_date", type: "varchar", length: 30, nullable: true })
  inspectionDate?: string;

  @Column({ name: "inspector_name", type: "text", nullable: true })
  inspectorName?: string;

  @Column({ type: "int", default: 0 })
  score: number;

  @Column({ type: "varchar", length: 20, default: InspectionStatus.DRAFT })
  status: InspectionStatus;

  @Column({ type: "text", nullable: true })
  weather?: string;

  @Column({ name: "inspection_type", type: "text", nullable: true })
  inspectionType?: string;

  @Column({ name: "compliance_items", type: "text", array: true, nullable: true })
  complianceItems?: string[];

  @Column({ type: "text", nullable: true })
  observations?: string;

  @Column({ type: "text", nullable: true })
  recommendations?: string;

  @Column({ name: "follow_up_required", type: "varchar", length: 10, default: "no" })
  followUpRequired: string;

  @Column({ name: "follow_up_date", type: "varchar", length: 30, nullable: true })
  followUpDate?: string;

  @Column({ type: "text", nullable: true })
  priority?: string;

  @Column({ name: "submitted_at", type: "varchar", length: 40, nullable: true })
  submittedAt?: string;

  @Column({ name: "crop_id", type: "int", nullable: true })
  cropId?: number;

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  attachments?: InspectionAttachment[];

  @Index()
  @Column({ name: "created_by", type: "int", nullable: true })
  createdBy?: number;

  /**
   * The inspection request this report closes. Nullable: ad-hoc inspections
   * recorded without a prior request keep working. ON DELETE SET NULL so the
   * report survives the request being deleted (the migration owns the FK).
   * Uniqueness is enforced by UQ_inspections_inspection_request above.
   */
  @Column({ name: "inspection_request_id", type: "int", nullable: true })
  inspectionRequestId?: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
