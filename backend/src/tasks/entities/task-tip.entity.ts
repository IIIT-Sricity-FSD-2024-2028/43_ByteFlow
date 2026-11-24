import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { numericTransformer } from "../../database/column-helpers";

export const MAX_TASK_TIP = 5000;

/**
 * A farmer's tip for one announced task (one tip per task, ₹0–5000). It can
 * be set before anyone takes the task, so workers see it on the board; the
 * worker who takes it gets it in their next wage (payment_id marks it as paid).
 */
@Entity("task_tips")
export class TaskTip {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "task_id", type: "int", unique: true })
  taskId: number;

  @Column({ name: "farmer_id", type: "int" })
  farmerId: number;

  /** The worker who took the task; null while the announced task is still open. */
  @Column({ name: "worker_id", type: "int", nullable: true })
  workerId: number | null;

  @Column({ type: "numeric", precision: 10, scale: 2, transformer: numericTransformer })
  amount: number;

  /** The wage payment this tip was added to; null while it is still unpaid. */
  @Column({ name: "payment_id", type: "int", nullable: true })
  paymentId: number | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
