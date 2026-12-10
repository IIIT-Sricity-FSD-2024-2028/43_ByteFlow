import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { PlaceColumns } from '../common/place.entity';
import { User } from '../users/user.entity';

@Entity('worker_profiles')
export class WorkerProfile {
  @PrimaryColumn({ name: 'user_id', type: 'int' })
  userId: number;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ name: 'preferred_language', type: 'varchar', length: 20 })
  preferredLanguage: string;

  @Column({ type: 'text', array: true, nullable: true })
  skills: string[] | null;

  @Column({ name: 'experience_years', type: 'smallint', nullable: true })
  experienceYears: number | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  availability: string | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

@Entity('worker_locations')
export class WorkerLocation extends PlaceColumns {
  @PrimaryColumn({ name: 'worker_id', type: 'int' })
  workerId: number;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'worker_id' })
  worker?: User;
}
