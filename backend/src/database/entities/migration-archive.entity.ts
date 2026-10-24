import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";

/**
 * Audit-only copy of every record read from the legacy JSON store.
 * Never read by application code; kept so no source field is lost and the
 * import can be re-run or audited later.
 */
@Entity("migration_archive")
@Index(["collection"])
export class MigrationArchive {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "varchar", length: 80 })
  collection: string;

  @Column({ name: "record_id", type: "text", nullable: true })
  recordId?: string;

  @Column({ type: "jsonb" })
  payload: any;

  @CreateDateColumn({ name: "imported_at", type: "timestamptz" })
  importedAt: Date;
}
