import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";
import { UserRole } from "../../common/enums/role.enum";

export { UserRole };

@Entity("users")
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column()
  firstName: string;

  @Column({ nullable: true })
  lastName?: string;

  @Column()
  phone: string;

  @Column({ nullable: true })
  email?: string;

  @Column({ nullable: true })
  password?: string;

  @Column({ type: "enum", enum: UserRole })
  role: UserRole;

  @Column({ nullable: true })
  field?: string;

  @Column({ nullable: true })
  assignedSupervisorId?: number;

  @Column({ nullable: true })
  assignedFarmerId?: number;

  @Column({ default: "active" })
  status:
    | "active"
    | "pending"
    | "blocked"
    | "PENDING_VERIFICATION"
    | "VERIFIED"
    | "REJECTED";

  @Column({ default: 0 })
  attendance: number;

  @Column({ default: 0 })
  tasks: number;

  @Column({ nullable: true })
  joinedDate?: string;

  @Column({ nullable: true })
  createdBy?: number;

  @Column({ nullable: true })
  jobTitle?: string;

  @Column("simple-array", { nullable: true })
  skills?: string[];

  @Column({ default: false })
  farmerProfileCompleted: boolean;

  @Column({ type: "json", nullable: true })
  farmerProfile?: any;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
