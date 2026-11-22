import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from "typeorm";

/** A weather warning sent by a supervisor to a farmer they supervise. */
@Entity("weather_warnings")
@Index("IDX_weather_warnings_farmer_valid", ["farmerId", "validUntil"])
export class WeatherWarning {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "farmer_id", type: "int" })
  farmerId: number;

  @Column({ name: "supervisor_id", type: "int" })
  supervisorId: number;

  @Column({ name: "supervisor_name", type: "text" })
  supervisorName: string;

  @Column({ name: "hazard_type", type: "varchar", length: 30 })
  hazardType: string;

  @Column({ type: "varchar", length: 20 })
  severity: string;

  @Column({ type: "text" })
  title: string;

  @Column({ type: "text" })
  message: string;

  @Column({ name: "valid_until", type: "timestamptz" })
  validUntil: Date;

  @Column({ name: "acknowledged_at", type: "timestamptz", nullable: true })
  acknowledgedAt?: Date;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
