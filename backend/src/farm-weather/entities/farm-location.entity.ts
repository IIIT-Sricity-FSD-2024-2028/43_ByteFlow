import { Column, Entity, PrimaryColumn, UpdateDateColumn } from "typeorm";

/**
 * Coordinates of a farmer's farm. Kept out of users.farmer_profile on purpose:
 * user records are readable by every role, an exact position must not be.
 */
@Entity("farm_locations")
export class FarmLocation {
  @PrimaryColumn({ name: "farmer_id", type: "int" })
  farmerId: number;

  @Column({ type: "double precision" })
  latitude: number;

  @Column({ type: "double precision" })
  longitude: number;

  /** gps = shared by the farmer; village / district = looked up from the address. */
  @Column({ type: "varchar", length: 20 })
  precision: "gps" | "village" | "district";

  /** The address this position belongs to; a changed address invalidates it. */
  @Column({ name: "address_key", type: "text" })
  addressKey: string;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
