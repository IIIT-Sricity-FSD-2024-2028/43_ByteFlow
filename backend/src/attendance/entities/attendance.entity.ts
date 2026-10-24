import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from "typeorm";
import { numericTransformer } from "../../database/column-helpers";

@Entity("attendance")
@Index(["userId", "date"])
@Index(["farmerId", "date"])
export class Attendance {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "user_id", type: "int" })
  userId: number;

  @Column({ name: "farmer_id", type: "int", nullable: true })
  farmerId?: number;

  @Column({ type: "date" })
  date: string;

  @Column({ name: "check_in", type: "varchar", length: 20, nullable: true })
  checkIn?: string;

  @Column({ name: "check_out", type: "varchar", length: 20, nullable: true })
  checkOut?: string;

  @Column({ type: "varchar", length: 30, default: "pending_checkin" })
  status:
    | "pending_checkin"
    | "present"
    | "rejected"
    | "pending_checkout"
    | "approved";

  @Column({
    name: "hours_worked",
    type: "numeric",
    precision: 8,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  hoursWorked?: number;

  @Column({ name: "check_in_location", type: "jsonb", nullable: true })
  checkInLocation?: any;

  @Column({ name: "location_verification", type: "jsonb", nullable: true })
  locationVerification?: any;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
