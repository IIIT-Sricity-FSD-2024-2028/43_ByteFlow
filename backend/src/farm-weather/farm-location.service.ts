import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../users/entities/user.entity";
import { FarmLocation, FarmLocationSource } from "./entities/farm-location.entity";
import { GeoPoint } from "./farm-weather.types";
import { normalisePlace } from "./geo.util";
import { Geocoder } from "./sources/geocoder";
import {
  Coordinates,
  isValidCoordinates,
  isValidLatitude,
  isValidLongitude,
} from "../common/geo/distance";

export interface FarmAddressFields {
  addressLine?: string | null;
  villageTown?: string | null;
  district?: string | null;
  state?: string | null;
  pinCode?: string | null;
}

export interface ConfirmFarmLocationInput extends FarmAddressFields {
  latitude: number;
  longitude: number;
  source: FarmLocationSource;
}

/** The shape the frontend and the discovery service both read. */
export interface FarmLocationView {
  farmerId: number;
  latitude: number | null;
  longitude: number | null;
  source: FarmLocationSource | null;
  confirmedAt: Date | null;
  address: FarmAddressFields;
  addressLine: string | null;
  villageTown: string | null;
  district: string | null;
  state: string | null;
  pinCode: string | null;
  /** True when a confirmed coordinate pair exists — the discovery precondition. */
  confirmed: boolean;
  updatedAt: Date | null;
}

function addressKeyOf(address: FarmAddressFields): string {
  return [address.villageTown, address.district, address.state]
    .map(normalisePlace)
    .join("|");
}

@Injectable()
export class FarmLocationService {
  private readonly logger = new Logger(FarmLocationService.name);

  constructor(
    @InjectRepository(FarmLocation)
    private readonly locations: Repository<FarmLocation>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly geocoder: Geocoder,
  ) {}

  // ------------------------------------------------------------------
  // Reads
  // ------------------------------------------------------------------

  /**
   * The persisted farm location, or null.
   *
   * This is the ONLY source discovery is allowed to use. It never falls back to
   * a geocoded address when a confirmed pair is absent, because a farm that the
   * farmer has not confirmed must not silently drive a 15 km search.
   */
  async getConfirmed(farmerId: number): Promise<FarmLocationView | null> {
    const row = await this.locations.findOne({ where: { farmerId } });
    if (!row) return null;
    return this.toView(row);
  }

  async getCoordinates(farmerId: number): Promise<Coordinates | null> {
    const row = await this.locations.findOne({ where: { farmerId } });
    if (!row) return null;
    const latitude = Number(row.latitudeNum ?? row.latitude);
    const longitude = Number(row.longitudeNum ?? row.longitude);
    if (!isValidCoordinates(latitude, longitude)) return null;
    // A row with no confirmation is legacy weather-only data, not a farm the
    // farmer has agreed to for supervisor matching.
    if (row.confirmedAt === null || row.confirmedAt === undefined) return null;
    return { latitude, longitude };
  }

  private toView(row: FarmLocation): FarmLocationView {
    const latitude = Number(row.latitudeNum ?? row.latitude);
    const longitude = Number(row.longitudeNum ?? row.longitude);
    const hasCoords = isValidCoordinates(latitude, longitude);
    return {
      farmerId: Number(row.farmerId),
      latitude: hasCoords ? latitude : null,
      longitude: hasCoords ? longitude : null,
      source: (row.locationSource as FarmLocationSource) ?? null,
      confirmedAt: row.confirmedAt ?? null,
      addressLine: row.addressLine ?? null,
      villageTown: row.villageTown ?? null,
      district: row.district ?? null,
      state: row.state ?? null,
      pinCode: row.pinCode ?? null,
      address: {
        addressLine: row.addressLine ?? null,
        villageTown: row.villageTown ?? null,
        district: row.district ?? null,
        state: row.state ?? null,
        pinCode: row.pinCode ?? null,
      },
      confirmed: hasCoords && row.confirmedAt !== null && row.confirmedAt !== undefined,
      updatedAt: row.updatedAt ?? null,
    };
  }

  // ------------------------------------------------------------------
  // Writes
  // ------------------------------------------------------------------

  /**
   * Persist and confirm the farm location.
   *
   * Coordinates are validated here regardless of what the client sent, and the
   * farmer's own profile is updated in the same transaction so the address the
   * rest of the product shows agrees with the coordinates discovery uses.
   */
  async confirm(
    farmerId: number,
    input: ConfirmFarmLocationInput,
  ): Promise<FarmLocationView> {
    if (!isValidLatitude(input?.latitude)) {
      throw new BadRequestException("Latitude must be a number between -90 and 90.");
    }
    if (!isValidLongitude(input?.longitude)) {
      throw new BadRequestException("Longitude must be a number between -180 and 180.");
    }
    const source = String(input.source || "").toUpperCase() as FarmLocationSource;
    if (!["GPS", "MAP", "MANUAL"].includes(source)) {
      throw new BadRequestException("Location source must be GPS, MAP or MANUAL.");
    }

    const farmer = await this.users.findOne({ where: { id: farmerId } });
    if (!farmer) throw new NotFoundException(`Farmer #${farmerId} not found`);
    if (farmer.role !== ("Farmer" as any)) {
      throw new ForbiddenException("Only a farmer can set a farm location.");
    }

    const address: FarmAddressFields = {
      addressLine: this.trimOrNull(input.addressLine),
      villageTown: this.trimOrNull(input.villageTown),
      district: this.trimOrNull(input.district),
      state: this.trimOrNull(input.state),
      pinCode: this.trimOrNull(input.pinCode),
    };
    if (address.pinCode && !/^[1-9][0-9]{5}$/.test(address.pinCode)) {
      throw new BadRequestException("PIN code must be 6 digits and cannot start with 0.");
    }
    if (!address.villageTown || !address.district || !address.state) {
      throw new BadRequestException(
        "Village/town, district and state are required to save the farm location.",
      );
    }

    const latitude = Number(input.latitude);
    const longitude = Number(input.longitude);

    const saved = await this.locations.manager.transaction(async (manager) => {
      const repo = manager.getRepository(FarmLocation);
      const users = manager.getRepository(User);

      const existing = await repo.findOne({ where: { farmerId } });
      const row =
        existing ??
        repo.create({
          farmerId,
          precision: source === "GPS" ? "gps" : "village",
          addressKey: addressKeyOf(address),
          latitude,
          longitude,
        });

      // Keep the legacy weather columns in step with the authoritative pair.
      row.latitude = latitude;
      row.longitude = longitude;
      row.latitudeNum = latitude.toFixed(7);
      row.longitudeNum = longitude.toFixed(7);
      row.precision = source === "GPS" ? "gps" : "village";
      row.addressKey = addressKeyOf(address);
      row.addressLine = address.addressLine;
      row.villageTown = address.villageTown;
      row.district = address.district;
      row.state = address.state;
      row.pinCode = address.pinCode;
      row.locationSource = source;
      row.confirmedAt = new Date();

      const persisted = await repo.save(row);

      // Mirror the structured address into the farmer profile so Profile
      // settings, weather and the supervisor view all read one address.
      const profile = { ...(farmer.farmerProfile || {}) };
      profile.location = {
        ...(profile.location || {}),
        villageTown: address.villageTown,
        district: address.district,
        state: address.state,
        pinCode: address.pinCode,
        ...(address.addressLine ? { addressLine: address.addressLine } : {}),
      };
      await users.update(farmerId, {
        farmerProfile: profile,
        farmerProfileCompleted: true,
      });

      return persisted;
    });

    return this.toView(saved);
  }

  private trimOrNull(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    const text = String(value).trim();
    return text === "" ? null : text.slice(0, 500);
  }

  // ------------------------------------------------------------------
  // Weather path (unchanged behaviour, kept for the existing feature)
  // ------------------------------------------------------------------

  async saveGps(farmerId: number, point: GeoPoint) {
    const farmer = await this.users.findOne({ where: { id: farmerId } });
    if (!farmer) throw new NotFoundException("Farmer not found");
    const key = addressKeyOf(farmer.farmerProfile?.location ?? {});
    if (key === "||") throw new BadRequestException("Save your farm address first");
    const existing = await this.locations.findOne({ where: { farmerId } });
    const row =
      existing ??
      this.locations.create({
        farmerId,
        precision: "gps",
        addressKey: key,
        latitude: point.latitude,
        longitude: point.longitude,
      });
    row.latitude = point.latitude;
    row.longitude = point.longitude;
    row.latitudeNum = Number(point.latitude).toFixed(7);
    row.longitudeNum = Number(point.longitude).toFixed(7);
    row.precision = "gps";
    row.addressKey = key;
    // Weather GPS is not a confirmed discovery location; only the explicit
    // farm-location confirmation sets confirmedAt.
    if (!row.locationSource) row.locationSource = "GPS";
    await this.locations.save(row);
    return { saved: true };
  }

  /** The farm's position for weather, looking the address up when it changes. */
  async resolve(farmer: User): Promise<FarmLocation | null> {
    const key = addressKeyOf(farmer.farmerProfile?.location ?? {});
    const saved = await this.locations.findOne({ where: { farmerId: farmer.id } });
    if (saved?.addressKey === key) return saved;

    const address = farmer.farmerProfile?.location;
    if (!address?.state) return null;
    try {
      const found = await this.geocoder.locate(address);
      if (!found) return null;
      const persisted =
        saved ??
        this.locations.create({
          farmerId: farmer.id,
          precision: found.precision,
          addressKey: key,
          latitude: found.latitude,
          longitude: found.longitude,
        });
      persisted.latitude = found.latitude;
      persisted.longitude = found.longitude;
      persisted.latitudeNum = Number(found.latitude).toFixed(7);
      persisted.longitudeNum = Number(found.longitude).toFixed(7);
      persisted.precision = found.precision;
      persisted.addressKey = key;
      // A geocoded address is a MANUAL approximation, never GPS.
      if (!persisted.locationSource) persisted.locationSource = "MANUAL";
      return await this.locations.save(persisted);
    } catch (error: any) {
      this.logger.warn(`Could not locate farm of farmer ${farmer.id}: ${error?.message}`);
      return null;
    }
  }
}
