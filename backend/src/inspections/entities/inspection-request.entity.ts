import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

export enum RequestType {
  INSPECTION = "inspection",
  OVERVIEW = "overview",
}

export enum RequestStatus {
  PENDING = "pending",
  ACCEPTED = "accepted",
  REJECTED = "rejected",
  COMPLETED = "completed",
}

@Entity("inspection_requests")
@Index(["supervisorId", "status"])
export class InspectionRequest {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "farmer_id", type: "int" })
  farmerId: number;

  @Column({ name: "farmer_name", type: "text" })
  farmerName: string;

  @Column({ name: "supervisor_id", type: "int" })
  supervisorId: number;

  @Column({ name: "request_type", type: "varchar", length: 20 })
  requestType: RequestType;

  @Column({ type: "varchar", length: 20, default: RequestStatus.PENDING })
  status: RequestStatus;

  @Column({ type: "text", nullable: true })
  message?: string;

  @Column({ name: "preferred_date", type: "varchar", length: 30, nullable: true })
  preferredDate?: string;

  @Column({ name: "farm_name", type: "text", nullable: true })
  farmName?: string;

  @Column({ name: "farm_id", type: "text", nullable: true })
  farmId?: string;

  @Column({ name: "responded_by", type: "int", nullable: true })
  respondedBy?: number;

  @Column({ name: "responded_at", type: "timestamp", nullable: true })
  respondedAt?: Date;

  @Column({ name: "response_note", type: "text", nullable: true })
  responseNote?: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
