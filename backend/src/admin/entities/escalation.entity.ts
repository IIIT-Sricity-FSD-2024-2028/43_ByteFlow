import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
} from "typeorm";

@Entity("escalations")
@Index(["signature"], { unique: true })
@Index(["resolvedAt"])
export class Escalation {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "text" })
  signature: string;

  @Column({ type: "varchar", length: 60, nullable: true })
  source?: string;

  @Column({ type: "varchar", length: 80, nullable: true })
  type?: string;

  @Column({ type: "varchar", length: 20, default: "medium" })
  priority: string;

  @Column({ type: "text" })
  description: string;

  @Column({ name: "created_by", type: "text", nullable: true })
  createdBy?: string;

  @Column({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @Column({ name: "resolved_at", type: "timestamptz", nullable: true })
  resolvedAt?: Date;

  @Column({ type: "text", nullable: true })
  resolution?: string;

  @Column({ name: "resolved_by", type: "int", nullable: true })
  resolvedBy?: number;
}
