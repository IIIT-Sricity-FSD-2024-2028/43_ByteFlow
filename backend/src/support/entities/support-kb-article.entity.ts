import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("support_kb_articles")
@Index(["isPublished", "categoryId"])
export class SupportKbArticle {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column({ type: "varchar", length: 160 })
  slug: string;

  @Column({ type: "varchar", length: 200 })
  title: string;

  @Column({ type: "text", nullable: true })
  summary?: string;

  @Column({ type: "text" })
  body: string;

  @Column({ name: "category_id", type: "integer", nullable: true })
  categoryId?: number | null;

  @Column({ name: "is_published", type: "boolean", default: false })
  isPublished: boolean;

  @Column({ name: "published_at", type: "timestamptz", nullable: true })
  publishedAt?: Date | null;

  @Column({ name: "created_by", type: "integer", nullable: true })
  createdBy?: number | null;

  @Column({ name: "updated_by", type: "integer", nullable: true })
  updatedBy?: number | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
