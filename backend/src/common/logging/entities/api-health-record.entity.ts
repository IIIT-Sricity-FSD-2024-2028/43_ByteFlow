import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
} from "typeorm";

@Entity("api_health_records")
@Index(["timestamp"])
export class ApiHealthRecord {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "timestamptz" })
  timestamp: Date;

  @Column({ type: "text" })
  endpoint: string;

  @Column({ type: "varchar", length: 10 })
  method: string;

  @Column({ name: "http_status", type: "int" })
  httpStatus: number;

  @Column({ name: "response_time_ms", type: "int" })
  responseTimeMs: number;

  @Column({ type: "boolean" })
  success: boolean;

  @Column({ name: "error_message", type: "text", nullable: true })
  errorMessage?: string;
}
