import { Column, Entity, PrimaryColumn, UpdateDateColumn } from "typeorm";

export type FarmLocationSource = "GPS" | "MAP" | "MANUAL";

/**
 * The farmer's farm position — the single source of truth for supervisor
 * discovery, farm display and (originally) weather.
 *
 * Kept out of users.farmer_profile on purpose: user records are readable by
 * every role, and an exact position and address must not be.
 *
 * `latitudeNum` / `longitudeNum` are the authoritative pair. `latitude` /
 * `longitude` are the legacy double-precision columns retained for the weather
 * feature; new writes populate both so the two never disagree.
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

  // ---- structured address (farm location onboarding) ----

  @Column({ name: "address_line", type: "text", nullable: true })
  addressLine?: string | null;

  @Column({ name: "village_town", type: "text", nullable: true })
  villageTown?: string | null;

  @Column({ type: "text", nullable: true })
  district?: string | null;

  @Column({ type: "varchar", length: 60, nullable: true })
  state?: string | null;

  @Column({ name: "pin_code", type: "varchar", length: 10, nullable: true })
  pinCode?: string | null;

  // ---- provenance ----

  @Column({ name: "location_source", type: "varchar", length: 20, nullable: true })
  locationSource?: FarmLocationSource | null;

  @Column({ name: "confirmed_at", type: "timestamptz", nullable: true })
  confirmedAt?: Date | null;

  /**
   * Authoritative coordinates as numeric(10,7). The pg driver returns these as
   * strings to avoid precision loss; always parse with Number().
   */
  @Column({
    name: "latitude_num",
    type: "numeric",
    precision: 10,
    scale: 7,
    nullable: true,
  })
  latitudeNum?: string | null;

  @Column({
    name: "longitude_num",
    type: "numeric",
    precision: 10,
    scale: 7,
    nullable: true,
  })
  longitudeNum?: string | null;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
