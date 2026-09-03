import { Entity, Column, PrimaryGeneratedColumn } from "typeorm";

@Entity("attendance")
export class Attendance {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ nullable: true })
  farmerId?: number;

  @Column()
  date: string;

  @Column({ nullable: true })
  checkIn?: string;

  @Column({ nullable: true })
  checkOut?: string;

  @Column({ default: "pending_checkin" })
  status:
    | "pending_checkin"
    | "present"
    | "rejected"
    | "pending_checkout"
    | "approved";

  @Column({ nullable: true })
  hoursWorked?: number;
}
