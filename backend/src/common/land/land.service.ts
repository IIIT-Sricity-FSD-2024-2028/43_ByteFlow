import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Crop } from "../../crops/entities/crop.entity";
import { CropPlan } from "../../crop-planning/entities/plan.entities";
import { User } from "../../users/entities/user.entity";
import {
  LIVE_CROP_STATUSES,
  LIVE_PLAN_STATUSES,
  RegisteredLand,
  areaText,
  convertArea,
  registeredLand,
  roundArea,
} from "./land-area";

export interface LandAllocation {
  /** The farmer's registered landholding, or null when the profile has none. */
  registered: RegisteredLand | null;
  /** Land already allocated to the farmer's other live crops, in the registered unit. */
  allocated: number;
  /** registered - allocated. Null when there is no registered landholding. */
  remaining: number | null;
  /** The live crops that make up `allocated`. */
  crops: Array<{ id: number; kind: "plan" | "legacy"; cropName: string; area: number; areaUnit: string }>;
}

/** Which allocation to leave out of the sum: the record being edited or re-checked. */
export interface LandExcept {
  planId?: number;
  cropId?: number;
}

/**
 * Compares the area a farmer allocates to crops with the land they registered.
 * Completed and cancelled crops release their land, so only live allocations count.
 */
@Injectable()
export class LandService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(CropPlan) private readonly plans: Repository<CropPlan>,
    @InjectRepository(Crop) private readonly crops: Repository<Crop>,
  ) {}

  /** The farmer's registered landholding, straight from the saved profile. */
  async registered(farmerId: number): Promise<RegisteredLand | null> {
    const farmer = await this.users.findOne({ where: { id: farmerId } });
    if (!farmer) throw new NotFoundException(`Farmer #${farmerId} not found`);
    return registeredLand(farmer.farmerProfile);
  }

  async allocation(farmerId: number, except: LandExcept = {}): Promise<LandAllocation> {
    const registered = await this.registered(farmerId);
    const [plans, legacy] = await Promise.all([
      this.plans.find({ where: { farmerId } }),
      this.crops.find({ where: { createdBy: farmerId } }),
    ]);

    const live = plans.filter((p) => LIVE_PLAN_STATUSES.includes(p.status) && p.id !== except.planId);
    const liveIds = new Set(live.map((p) => p.id));
    const rows: LandAllocation["crops"] = live.map((p) => ({
      id: p.id,
      kind: "plan",
      cropName: p.cropName,
      area: Number(p.area),
      areaUnit: p.areaUnit,
    }));

    for (const crop of legacy) {
      // An accepted plan already writes a crops row for the same cycle: count it once, as the plan.
      if (crop.planId && liveIds.has(Number(crop.planId))) continue;
      if (!LIVE_CROP_STATUSES.includes(String(crop.status))) continue;
      if (crop.id === except.cropId) continue;
      // Legacy rows were always recorded in acres.
      rows.push({ id: crop.id, kind: "legacy", cropName: crop.name, area: Number(crop.area), areaUnit: "Acres" });
    }

    const unit = registered?.unit ?? "Acres";
    let allocated = 0;
    for (const row of rows) {
      const converted = convertArea(row.area, row.areaUnit, unit);
      if (converted === null) {
        throw new BadRequestException(
          `Your land is recorded in ${unit}, but "${row.cropName}" is in ${row.areaUnit}. ` +
            "Update your farm area in acres, hectares, gunta or cents so the land can be checked.",
        );
      }
      allocated += converted;
    }

    allocated = roundArea(allocated);
    return {
      registered,
      allocated,
      remaining: registered ? roundArea(Math.max(registered.area - allocated, 0)) : null,
      crops: rows,
    };
  }

  /** The same figures in another unit, for a form that works in the plot's unit. */
  allocationIn(land: LandAllocation, unit?: string): LandAllocation {
    if (!land.registered || !unit || unit === land.registered.unit) return land;
    const convert = (value: number) => {
      const converted = convertArea(value, land.registered!.unit, unit);
      return converted === null ? value : roundArea(converted);
    };
    return {
      registered: { area: convert(land.registered.area), unit },
      allocated: convert(land.allocated),
      remaining: land.remaining === null ? null : convert(land.remaining),
      crops: land.crops.map((crop) => ({ ...crop, area: convert(crop.area), areaUnit: unit })),
    };
  }

  /**
   * Throws unless `area` fits in what is left after the farmer's other live crops.
   * Pass the record being edited in `except` so it does not count against itself.
   */
  async assertFits(farmerId: number, area: number, areaUnit: string, except: LandExcept = {}): Promise<LandAllocation> {
    const land = await this.allocation(farmerId, except);
    if (!land.registered) {
      throw new BadRequestException(
        "Add your total land area to your farm profile before adding crops, so the area can be checked.",
      );
    }
    const requested = convertArea(Number(area), areaUnit, land.registered.unit);
    if (requested === null) {
      throw new BadRequestException(
        `Your land is recorded in ${land.registered.unit}, so the crop area must also be in acres, hectares, gunta or cents.`,
      );
    }
    const requestedRounded = roundArea(requested);
    if (requestedRounded > land.remaining! + 0.0001) {
      const unit = land.registered.unit;
      const used = land.allocated > 0 ? ` (${areaText(land.allocated)} ${unit} is already allocated to your other crops)` : "";
      throw new BadRequestException(
        `Your land is ${areaText(land.registered.area)} ${unit} and only ${areaText(land.remaining!)} ${unit} is still free${used}. ` +
          `Reduce this crop to ${areaText(land.remaining!)} ${unit} or less.`,
      );
    }
    return land;
  }
}
