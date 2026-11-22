import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, MoreThan, Not, Repository } from "typeorm";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { CropStatus, Crop } from "../crops/entities/crop.entity";
import { NotificationsService } from "../notifications/notifications.service";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { User } from "../users/entities/user.entity";
import { SendWarningDto } from "./dto/farm-weather.dto";
import { WeatherWarning } from "./entities/weather-warning.entity";
import { FarmLocationService } from "./farm-location.service";
import { Hazard, HazardLevel, LEVEL_RANK } from "./farm-weather.types";
import { assessForecast } from "./forecast-risk";
import { CycloneFeed } from "./sources/cyclone.feed";
import { ForecastClient } from "./sources/forecast.client";
import { OfficialAlertsFeed } from "./sources/official-alerts.feed";

export type Risk = HazardLevel | "clear" | "unknown";

const RISK_ORDER: Risk[] = ["high", "medium", "unknown", "low", "clear"];

/** Only the fields a supervisor needs; never the raw user row. */
function farmerView(farmer: User) {
  const profile = farmer.farmerProfile ?? {};
  const land = profile.landDetails ?? profile.farmDetails ?? {};
  return {
    id: farmer.id,
    name: farmer.name,
    phone: farmer.phone || null,
    email: farmer.email || null,
    farmName: profile.farmName || null,
    address: profile.location ?? null,
    farmArea: profile.farmArea ?? land.totalAcreage ?? land.area ?? null,
    farmAreaUnit: profile.farmAreaUnit || "Acres",
    soilType: profile.soilType || land.soilType || null,
    irrigationSource: profile.irrigationSource || land.irrigationSource || land.irrigationType || null,
    ownership: profile.ownership || land.ownershipType || null,
    farmingMethod: profile.farmingMethod || null,
    farmingExperience: profile.farmingExperience ?? null,
    notes: profile.notes || null,
  };
}

@Injectable()
export class FarmWeatherService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Supervision)
    private readonly supervisions: Repository<Supervision>,
    @InjectRepository(Crop)
    private readonly crops: Repository<Crop>,
    @InjectRepository(WeatherWarning)
    private readonly warnings: Repository<WeatherWarning>,
    private readonly locations: FarmLocationService,
    private readonly forecasts: ForecastClient,
    private readonly officialAlerts: OfficialAlertsFeed,
    private readonly cyclones: CycloneFeed,
    private readonly notifications: NotificationsService,
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

  async assess(farmer: User) {
    const location = await this.locations.resolve(farmer);
    if (!location) {
      return {
        location: null,
        forecast: null,
        hazards: [] as Hazard[],
        risk: "unknown" as Risk,
        sources: { forecast: false, officialAlerts: false, cyclones: false },
      };
    }

    const [forecast, official, cyclone] = await Promise.all([
      this.forecasts.get(location),
      this.officialAlerts.near(location, farmer.farmerProfile?.location ?? {}),
      this.cyclones.near(location),
    ]);
    const hazards = [
      ...official.hazards,
      ...cyclone.hazards,
      ...(forecast ? assessForecast(forecast.days) : []),
    ].sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
    const sources = { forecast: !!forecast, officialAlerts: official.ok, cyclones: cyclone.ok };

    // "Clear" is only claimed when every source actually answered.
    let risk: Risk = Object.values(sources).every(Boolean) ? "clear" : "unknown";
    const worst = hazards[0]?.level;
    if (worst && (risk === "clear" || worst !== "low")) risk = worst;

    return {
      location: {
        latitude: location.latitude,
        longitude: location.longitude,
        precision: location.precision,
      },
      forecast,
      hazards,
      risk,
      sources,
    };
  }

  async listSupervisedFarmers(supervisorId: number) {
    const accepted = await this.supervisions.find({ where: { supervisorId, status: "accepted" } });
    const ids = [...new Set(accepted.map((row) => Number(row.farmerId)))];
    if (!ids.length) return [];

    const [farmers, crops, warnings] = await Promise.all([
      this.users.find({ where: { id: In(ids) } }),
      this.crops.find({ where: { createdBy: In(ids), status: Not(CropStatus.HARVESTED) } }),
      this.warnings.find({
        where: { supervisorId, farmerId: In(ids), validUntil: MoreThan(new Date()) },
        order: { createdAt: "DESC" },
      }),
    ]);
    const rows = await Promise.all(
      farmers
        .filter((farmer) => !farmer.deletedAt)
        .map(async (farmer) => {
          const { forecast, hazards, risk, sources } = await this.assess(farmer);
          return {
            farmer: farmerView(farmer),
            crops: crops.filter((crop) => crop.createdBy === farmer.id).map((crop) => crop.name),
            current: forecast?.current ?? null,
            hazards,
            sources,
            // Lets the supervisor see which alerts the farmer has been told about.
            warnings: warnings.filter((warning) => warning.farmerId === farmer.id),
            risk,
          };
        }),
    );
    return rows.sort((a, b) => RISK_ORDER.indexOf(a.risk) - RISK_ORDER.indexOf(b.risk));
  }

  async getFarmerDetails(supervisorId: number, farmerId: number) {
    const farmer = await this.supervisedFarmer(supervisorId, farmerId);
    const [crops, weather, warnings] = await Promise.all([
      this.crops.find({ where: { createdBy: farmerId }, order: { createdAt: "DESC" } }),
      this.assess(farmer),
      this.warnings.find({
        where: { farmerId, supervisorId },
        order: { createdAt: "DESC" },
        take: 20,
      }),
    ]);
    return {
      farmer: farmerView(farmer),
      crops: crops.filter((crop) => crop.status !== CropStatus.HARVESTED),
      harvestedCount: crops.filter((crop) => crop.status === CropStatus.HARVESTED).length,
      weather,
      warnings,
    };
  }

  async sendWarning(supervisorId: number, farmerId: number, dto: SendWarningDto) {
    await this.supervisedFarmer(supervisorId, farmerId);
    const supervisor = await this.users.findOne({ where: { id: supervisorId } });
    const warning = await this.warnings.save(
      this.warnings.create({
        farmerId,
        supervisorId,
        supervisorName: supervisor?.name || "Your supervisor",
        hazardType: dto.hazardType,
        severity: dto.severity,
        title: dto.title.trim(),
        message: dto.message.trim(),
        validUntil: new Date(Date.now() + dto.validHours * 3_600_000),
      }),
    );
    await this.notifications.create({
      userId: farmerId,
      type: "weather_warning",
      title: `Weather warning: ${warning.title}`,
      body: warning.message,
      link: "/farmer/warnings",
      dedupeKey: `weather-warning:${warning.id}`,
    });
    this.broadcastGateway.notifyUser(farmerId, "weather-warnings:change", { id: warning.id });
    return warning;
  }

  async getMyWarnings(farmerId: number) {
    return this.warnings.find({
      where: { farmerId, validUntil: MoreThan(new Date()) },
      order: { createdAt: "DESC" },
    });
  }

  async acknowledge(farmerId: number, id: number) {
    const warning = await this.warnings.findOne({ where: { id, farmerId } });
    if (!warning) throw new NotFoundException("Warning not found");
    if (warning.acknowledgedAt) return warning;

    warning.acknowledgedAt = new Date();
    await this.warnings.save(warning);
    const farmer = await this.users.findOne({ where: { id: farmerId } });
    await this.notifications.create({
      userId: warning.supervisorId,
      type: "weather_warning_seen",
      title: "Farmer saw your weather warning",
      body: `${farmer?.name || "The farmer"} acknowledged "${warning.title}".`,
      link: `/supervisor/farmer-details?id=${farmerId}`,
      dedupeKey: `weather-warning:${id}:seen`,
    });
    this.broadcastGateway.notifyUser(warning.supervisorId, "weather-warnings:change", { id });
    return warning;
  }

  private async supervisedFarmer(supervisorId: number, farmerId: number): Promise<User> {
    const supervision = await this.supervisions.findOne({
      where: { supervisorId, farmerId, status: "accepted" },
    });
    if (!supervision) {
      throw new ForbiddenException("You can only access farmers you are currently supervising.");
    }
    const farmer = await this.users.findOne({ where: { id: farmerId } });
    if (!farmer || farmer.deletedAt) throw new NotFoundException("Farmer not found");
    return farmer;
  }
}
