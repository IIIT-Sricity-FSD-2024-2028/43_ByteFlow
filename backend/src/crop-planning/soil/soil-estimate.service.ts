import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { FarmLocationService } from "../../farm-weather/farm-location.service";
import { User } from "../../users/entities/user.entity";
import { FarmSoilEstimate } from "../entities/soil-estimate.entity";
import { SoilEstimateValues } from "../logic/nutrients";
import { SoilGridsClient } from "./soilgrids.client";

const KEEP_MS = 365 * 24 * 3600_000; // soil maps change rarely
const RETRY_ERROR_MS = 3600_000;
/** How long an assessment waits for a first lookup before answering without it. */
const WAIT_MS = 8_000;

export type SoilEstimateResult =
  | { status: "ok"; values: SoilEstimateValues }
  | { status: "no_location" | "no_data" | "pending" | "error"; values: null; message: string };

const same = (a: number, b: number) => Math.abs(a - b) < 1e-4;

/**
 * Soil at the farm's position: the farm-weather location (GPS, else the
 * geocoded address), then a cached SoilGrids lookup for that point.
 */
@Injectable()
export class SoilEstimateService {
  private readonly logger = new Logger(SoilEstimateService.name);
  private readonly inFlight = new Map<number, Promise<FarmSoilEstimate>>();

  constructor(
    @InjectRepository(FarmSoilEstimate) private readonly estimates: Repository<FarmSoilEstimate>,
    private readonly locations: FarmLocationService,
    private readonly soilgrids: SoilGridsClient,
  ) {}

  async forFarmer(farmer: User): Promise<SoilEstimateResult> {
    const place = await this.locations.resolve(farmer);
    if (!place) {
      return { status: "no_location", values: null, message: "Your farm's position could not be found from your address, so soil cannot be estimated." };
    }
    const saved = await this.estimates.findOne({ where: { farmerId: farmer.id } });
    const age = saved ? Date.now() - new Date(saved.fetchedAt).getTime() : Infinity;
    const samePoint = saved && same(saved.latitude, place.latitude) && same(saved.longitude, place.longitude);
    const fresh = samePoint && (saved!.status === "error" ? age < RETRY_ERROR_MS : age < KEEP_MS);

    let row: FarmSoilEstimate | null = fresh ? saved! : null;
    if (!row) {
      const lookup = this.lookup(farmer.id, place.latitude, place.longitude, place.precision);
      row = await Promise.race([lookup, new Promise<null>((resolve) => setTimeout(() => resolve(null), WAIT_MS))]);
      if (!row) {
        return { status: "pending", values: null, message: "Looking up the soil at your farm's location. Check again in a minute." };
      }
    }
    if (row.status === "no_data") {
      return { status: "no_data", values: null, message: "The global soil map has no value at your farm's position (it masks towns and water)." };
    }
    if (row.status === "error") {
      return { status: "error", values: null, message: "The soil map service could not be reached. Try again later." };
    }
    return {
      status: "ok",
      values: {
        ph: row.ph,
        organicCarbon: row.organicCarbon,
        totalNitrogen: row.totalNitrogen,
        latitude: row.latitude,
        longitude: row.longitude,
        precision: row.precision,
        fetchedAt: new Date(row.fetchedAt).toISOString().slice(0, 10),
      },
    };
  }

  /** One lookup per farmer at a time; the result is saved even if the caller stopped waiting. */
  private lookup(farmerId: number, latitude: number, longitude: number, precision: string): Promise<FarmSoilEstimate> {
    const running = this.inFlight.get(farmerId);
    if (running) return running;
    const task = (async () => {
      const base = { farmerId, latitude, longitude, precision, fetchedAt: new Date(), depth: "0-15cm" };
      try {
        const values = await this.soilgrids.topsoil(latitude, longitude);
        const empty = values.ph === null && values.organicCarbon === null && values.totalNitrogen === null;
        return await this.estimates.save({ ...base, ...values, status: empty ? "no_data" : "ok", error: null } as FarmSoilEstimate);
      } catch (error: any) {
        this.logger.warn(`Soil lookup failed for farmer ${farmerId}: ${error?.message}`);
        return await this.estimates.save({
          ...base, ph: null, organicCarbon: null, totalNitrogen: null, status: "error", error: String(error?.message || error).slice(0, 300),
        } as FarmSoilEstimate);
      } finally {
        this.inFlight.delete(farmerId);
      }
    })();
    this.inFlight.set(farmerId, task);
    return task;
  }
}
