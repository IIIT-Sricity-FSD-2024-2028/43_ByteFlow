import { Entity, Column, PrimaryGeneratedColumn } from "typeorm";

@Entity("attendance")
export class Attendance {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column()
  date: string;

  @Column({ nullable: true })
  checkIn?: string;

  @Column({ nullable: true })
  checkOut?: string;

  @Column({ default: "present" })
  status:
    | "present"
    | "absent"
    | "leave"
    | "pending_checkin"
    | "pending_checkout"
    | "approved";
}
