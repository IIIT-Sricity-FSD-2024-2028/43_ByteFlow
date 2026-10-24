import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";

/**
 * Rows the importer could not insert without inventing data: duplicate
 * natural keys, missing required parents, invalid values. They are retained
 * here (with the reason and the original payload) instead of being dropped.
 */
@Entity("migration_quarantine")
@Index(["collection"])
export class MigrationQuarantine {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "varchar", length: 80 })
  collection: string;

  @Column({ name: "record_id", type: "text", nullable: true })
  recordId?: string;

  @Column({ type: "text" })
  reason: string;

  @Column({ type: "jsonb" })
  payload: any;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
