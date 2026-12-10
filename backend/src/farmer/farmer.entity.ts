import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { numeric, PlaceColumns } from '../common/place.entity';
import { User } from '../users/user.entity';

const optional = (name: string, length: number) => ({ name, type: 'varchar' as const, length, nullable: true });

@Entity('farmer_profiles')
export class FarmerProfile {
  @PrimaryColumn({ name: 'user_id', type: 'int' })
  userId: number;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ name: 'preferred_language', type: 'varchar', length: 20 })
  preferredLanguage: string;

  @Column({ name: 'farming_experience', type: 'smallint', nullable: true })
  farmingExperience: number | null;

  @Column(optional('farming_method', 60))
  farmingMethod: string | null;

  @Column(optional('farm_name', 100))
  farmName: string | null;

  @Column({ name: 'farm_area', type: 'numeric', precision: 10, scale: 2, nullable: true, transformer: numeric })
  farmArea: number | null;

  @Column(optional('farm_area_unit', 10))
  farmAreaUnit: string | null;

  @Column(optional('ownership', 30))
  ownership: string | null;

  @Column(optional('soil_type', 20))
  soilType: string | null;

  @Column(optional('irrigation_source', 30))
  irrigationSource: string | null;

  @Column(optional('past_crops', 200))
  pastCrops: string | null;

  @Column(optional('farming_spend', 100))
  farmingSpend: string | null;

  @Column(optional('land_problem', 500))
  landProblem: string | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

// Kept apart from the account: an exact farm position must not travel with user records.
@Entity('farm_locations')
export class FarmLocation extends PlaceColumns {
  @PrimaryColumn({ name: 'farmer_id', type: 'int' })
  farmerId: number;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'farmer_id' })
  farmer?: User;
}
