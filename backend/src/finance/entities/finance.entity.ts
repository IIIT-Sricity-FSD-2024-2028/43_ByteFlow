import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";
import { numericTransformer } from "../../database/column-helpers";

@Entity("finance")
export class Finance {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    type: "numeric",
    precision: 14,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  revenue: number;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  expenses: {
    labour: number;
    fertilizer: number;
    equipment: number;
    seeds: number;
    water: number;
    others: number;
  };

  @Column({ name: "expense_categories", type: "text", array: true, nullable: true })
  expenseCategories: string[];

  @Column({ name: "created_by", type: "int", nullable: true })
  createdBy: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
