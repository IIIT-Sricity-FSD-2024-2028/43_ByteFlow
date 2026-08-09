import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("farmers")
export class Farmer {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column()
  phone: string;

  @Column()
  location: string;

  @Column()
  land_area: string;

  @Column()
  land_ownership: string;

  @Column()
  soil_type: string;

  @Column()
  water_source: string;

  @Column()
  past_crop: string;

  @Column({ nullable: true })
  land_problem?: string;

  @Column({ type: "json", nullable: true })
  subscription?: any;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
