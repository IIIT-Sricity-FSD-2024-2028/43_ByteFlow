import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
  CreateDateColumn,
} from "typeorm";

@Entity("reference_degrees")
@Index(["level", "program"])
export class ReferenceDegree {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "varchar", length: 20 })
  level: string;

  @Column({ type: "text" })
  program: string;

  @Column({ type: "text", nullable: true })
  specialization?: string | null;

  @Column({ type: "boolean", default: true })
  active: boolean;

  @Column({ type: "text" })
  source: string;

  @Column({ name: "dataset_version", type: "varchar", length: 40 })
  datasetVersion: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
