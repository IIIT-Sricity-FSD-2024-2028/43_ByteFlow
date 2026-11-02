import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("support_sla_policies")
export class SupportSlaPolicy {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column({ type: "varchar", length: 10 })
  priority: string;

  @Column({ name: "first_response_minutes", type: "integer" })
  firstResponseMinutes: number;

  @Column({ name: "resolution_minutes", type: "integer" })
  resolutionMinutes: number;

  @Column({ name: "use_business_hours", type: "boolean", default: false })
  useBusinessHours: boolean;

  @Column({ name: "updated_by", type: "integer", nullable: true })
  updatedBy?: number | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
