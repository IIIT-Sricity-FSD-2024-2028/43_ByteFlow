import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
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
export class InspectionRequest {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  farmerId: number;

  @Column()
  farmerName: string;

  @Column()
  supervisorId: number;

  @Column({
    type: "enum",
    enum: RequestType,
  })
  requestType: RequestType;

  @Column({
    type: "enum",
    enum: RequestStatus,
    default: RequestStatus.PENDING,
  })
  status: RequestStatus;

  @Column({ type: "text", nullable: true })
  message?: string;

  @Column({ nullable: true })
  preferredDate?: string;

  @Column({ nullable: true })
  farmName?: string;

  @Column({ nullable: true })
  farmId?: string;

  @Column({ nullable: true })
  respondedBy?: number;

  @Column({ nullable: true })
  respondedAt?: string;

  @Column({ nullable: true })
  responseNote?: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
