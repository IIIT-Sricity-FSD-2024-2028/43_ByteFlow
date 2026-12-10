import { Column, UpdateDateColumn, ValueTransformer } from 'typeorm';

export const numeric: ValueTransformer = { to: (value) => value, from: (value) => (value === null ? null : Number(value)) };

// A confirmed position and its address. Each owner type has its own table, readable only by its owner.
export abstract class PlaceColumns {
  @Column({ type: 'numeric', precision: 10, scale: 7, transformer: numeric })
  latitude: number;

  @Column({ type: 'numeric', precision: 10, scale: 7, transformer: numeric })
  longitude: number;

  @Column({ type: 'varchar', length: 10 })
  source: string;

  @Column({ name: 'address_line', type: 'varchar', length: 300, nullable: true })
  addressLine: string | null;

  @Column({ name: 'village_town', type: 'varchar', length: 120 })
  villageTown: string;

  @Column({ type: 'varchar', length: 120 })
  district: string;

  @Column({ type: 'varchar', length: 60 })
  state: string;

  @Column({ name: 'pin_code', type: 'varchar', length: 6 })
  pinCode: string;

  @Column({ name: 'confirmed_at', type: 'timestamptz' })
  confirmedAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
