import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
} from "typeorm";

@Entity("wages")
export class Wage {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column()
  month: string;

  @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
  hoursWorked: number;

  @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
  dailyRate: number;

  @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
  totalAmount: number;

  @Column({ default: "pending" })
  paymentStatus: "paid" | "pending";

  @Column({ nullable: true })
  paymentDate?: string;

  @Column({ nullable: true })
  createdBy?: number;

  @CreateDateColumn()
  createdAt: Date;
}
