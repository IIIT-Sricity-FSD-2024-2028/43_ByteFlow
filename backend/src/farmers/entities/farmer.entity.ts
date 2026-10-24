import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

@Entity("farmers")
export class Farmer {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "text" })
  name: string;

  @Index()
  @Column({ type: "text", nullable: true })
  phone?: string;

  @Column({ type: "text", nullable: true })
  location?: string;

  @Column({ name: "land_area", type: "text", nullable: true })
  land_area?: string;

  @Column({ name: "land_ownership", type: "text", nullable: true })
  land_ownership?: string;

  @Column({ name: "soil_type", type: "text", nullable: true })
  soil_type?: string;

  @Column({ name: "water_source", type: "text", nullable: true })
  water_source?: string;

  @Column({ name: "past_crop", type: "text", nullable: true })
  past_crop?: string;

  @Column({ name: "land_problem", type: "text", nullable: true })
  land_problem?: string;

  @Column({ type: "jsonb", nullable: true })
  subscription?: any;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
