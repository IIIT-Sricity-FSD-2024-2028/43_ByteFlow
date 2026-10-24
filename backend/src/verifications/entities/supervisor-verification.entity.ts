import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

@Entity("supervisor_verifications")
@Index(["userId"], { unique: true })
export class SupervisorVerification {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "user_id", type: "int" })
  userId: number;

  @Column({ type: "varchar", length: 30, default: "PENDING_VERIFICATION" })
  status: "PENDING_VERIFICATION" | "VERIFIED" | "REJECTED";

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  documents: any[];

  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  certifications: any[];

  @Column({ type: "jsonb", nullable: true })
  education?: any;

  @Column({ type: "jsonb", nullable: true })
  experience?: any;

  @Column({ name: "rejection_reason", type: "text", nullable: true })
  rejectionReason?: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
