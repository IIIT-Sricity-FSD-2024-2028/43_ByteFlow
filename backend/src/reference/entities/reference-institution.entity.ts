import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
  CreateDateColumn,
} from "typeorm";

@Entity("reference_institutions")
@Index(["state"])
export class ReferenceInstitution {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "text" })
  name: string;

  @Column({ type: "varchar", length: 60 })
  state: string;

  @Column({ type: "varchar", length: 60 })
  type: string;

  @Column({ type: "text", nullable: true })
  recognition?: string | null;

  @Column({ type: "boolean", default: true })
  active: boolean;

  @Column({ type: "text" })
  source: string;

  @Column({ name: "dataset_version", type: "varchar", length: 40 })
  datasetVersion: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
