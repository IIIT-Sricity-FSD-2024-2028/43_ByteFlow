import { Column, Entity, PrimaryColumn } from "typeorm";

/**
 * Topsoil estimate for a farm's position, from ISRIC SoilGrids. One row per
 * farmer, refreshed when the farm position changes. Used only when the plot
 * has no soil test; it is an estimate from a 250 m global map, not a test.
 */
@Entity("farm_soil_estimates")
export class FarmSoilEstimate {
  @PrimaryColumn({ name: "farmer_id", type: "int" })
  farmerId: number;

  @Column({ type: "double precision" })
  latitude: number;

  @Column({ type: "double precision" })
  longitude: number;

  /** How the farm position was found: gps, village or district (farm-weather). */
  @Column({ type: "varchar", length: 20 })
  precision: string;

  /** ok = values found; no_data = SoilGrids has no value here (towns, water); error = lookup failed. */
  @Column({ type: "varchar", length: 20 })
  status: "ok" | "no_data" | "error";

  @Column({ type: "double precision", nullable: true })
  ph: number | null;

  /** Soil organic carbon, % (SoilGrids "soc"). */
  @Column({ name: "organic_carbon", type: "double precision", nullable: true })
  organicCarbon: number | null;

  /** Total nitrogen, g/kg (SoilGrids "nitrogen"); not the "available N" a soil test reports. */
  @Column({ name: "total_nitrogen", type: "double precision", nullable: true })
  totalNitrogen: number | null;

  @Column({ type: "varchar", length: 20, default: "0-15cm" })
  depth: string;

  @Column({ type: "text", nullable: true })
  error: string | null;

  @Column({ name: "fetched_at", type: "timestamptz" })
  fetchedAt: Date;
}
