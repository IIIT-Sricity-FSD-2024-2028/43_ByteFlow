import { BadRequestException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../users/entities/user.entity";
import { FarmLocation } from "./entities/farm-location.entity";
import { GeoPoint } from "./farm-weather.types";
import { normalisePlace } from "./geo.util";
import { Geocoder } from "./sources/geocoder";

function addressKey(profile: any): string {
  const { villageTown, district, state } = profile?.location ?? {};
  return [villageTown, district, state].map(normalisePlace).join("|");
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

  async saveGps(farmerId: number, point: GeoPoint) {
    const farmer = await this.users.findOne({ where: { id: farmerId } });
    if (!farmer) throw new NotFoundException("Farmer not found");
    const key = addressKey(farmer.farmerProfile);
    if (key === "||") throw new BadRequestException("Save your farm address first");
    await this.locations.save({
      farmerId,
      latitude: point.latitude,
      longitude: point.longitude,
      precision: "gps",
      addressKey: key,
    });
    return { saved: true };
  }

  /** The farm's position, looking the address up again whenever it changes. */
  async resolve(farmer: User): Promise<FarmLocation | null> {
    const key = addressKey(farmer.farmerProfile);
    const saved = await this.locations.findOne({ where: { farmerId: farmer.id } });
    if (saved?.addressKey === key) return saved;

    const address = farmer.farmerProfile?.location;
    if (!address?.state) return null;
    try {
      const found = await this.geocoder.locate(address);
      if (!found) return null;
      return await this.locations.save({ farmerId: farmer.id, ...found, addressKey: key } as FarmLocation);
    } catch (error: any) {
      this.logger.warn(`Could not locate farm of farmer ${farmer.id}: ${error?.message}`);
      return null;
    }
  }
}
