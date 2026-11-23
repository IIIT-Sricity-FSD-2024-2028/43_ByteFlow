import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../users/entities/user.entity";
import { CropHistory, CropPlan, FarmPlot, SoilTest } from "./entities/plan.entities";
import { isIsoDate, todayIst } from "./logic/dates";

const AREA_UNITS = ["Acres", "Hectares", "Bigha", "Gunta", "Cents"];
const SOIL_FIELDS = ["ph", "organicCarbon", "nitrogen", "phosphorus", "potassium"] as const;
const SOIL_LIMITS: Record<string, [number, number]> = {
  ph: [0, 14],
  organicCarbon: [0, 100],
  nitrogen: [0, 5000],
  phosphorus: [0, 2000],
  potassium: [0, 5000],
};

const text = (v: unknown, max = 200) => {
  const s = String(v ?? "").trim().replace(/\s+/g, " ");
  return s ? s.slice(0, max) : null;
};

/** Farm plots and their soil tests. A farmer only ever sees their own. */
@Injectable()
export class PlotsService {
  constructor(
    @InjectRepository(FarmPlot) private readonly plots: Repository<FarmPlot>,
    @InjectRepository(SoilTest) private readonly tests: Repository<SoilTest>,
    @InjectRepository(CropPlan) private readonly plans: Repository<CropPlan>,
    @InjectRepository(CropHistory) private readonly history: Repository<CropHistory>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  /** Every farmer has a default plot, created from the profile the first time it is needed. */
  async list(farmerId: number): Promise<FarmPlot[]> {
    const found = await this.plots.find({ where: { farmerId }, order: { isDefault: "DESC", id: "ASC" } });
    if (found.length) return found;
    const farmer = await this.users.findOne({ where: { id: farmerId } });
    if (!farmer) throw new NotFoundException("Farmer not found");
    const profile = farmer.farmerProfile ?? {};
    const area = parseFloat(String(profile.farmArea ?? ""));
    const plot = await this.plots.save(
      this.plots.create({
        farmerId,
        name: "Main farm",
        area: Number.isFinite(area) && area > 0 ? area : null,
        areaUnit: AREA_UNITS.includes(profile.farmAreaUnit) ? profile.farmAreaUnit : "Acres",
        soilType: text(profile.soilType),
        irrigation: text(profile.irrigationSource),
        isDefault: true,
      }),
    );
    return [plot];
  }

  async owned(farmerId: number, plotId: number): Promise<FarmPlot> {
    const plot = await this.plots.findOne({ where: { id: plotId } });
    if (!plot) throw new NotFoundException("Plot not found");
    if (plot.farmerId !== farmerId) throw new ForbiddenException("This plot belongs to another farmer.");
    return plot;
  }

  private plotFields(body: any, partial: boolean): Partial<FarmPlot> {
    const out: Partial<FarmPlot> = {};
    if (!partial || body.name !== undefined) {
      const name = text(body.name, 80);
      if (!name) throw new BadRequestException("Give the plot a name.");
      out.name = name;
    }
    if (body.area !== undefined && body.area !== null && body.area !== "") {
      const area = Number(body.area);
      if (!Number.isFinite(area) || area <= 0 || area > 100000) throw new BadRequestException("Area must be a number greater than 0.");
      out.area = area;
    } else if (body.area === null || body.area === "") out.area = null;
    if (body.areaUnit !== undefined) {
      if (!AREA_UNITS.includes(body.areaUnit)) throw new BadRequestException(`Area unit must be one of: ${AREA_UNITS.join(", ")}.`);
      out.areaUnit = body.areaUnit;
    }
    if (body.soilType !== undefined) out.soilType = text(body.soilType, 60);
    if (body.irrigation !== undefined) out.irrigation = text(body.irrigation, 60);
    return out;
  }

  async create(farmerId: number, body: any): Promise<FarmPlot> {
    await this.list(farmerId);
    return this.plots.save(this.plots.create({ farmerId, isDefault: false, areaUnit: "Acres", ...this.plotFields(body || {}, false) }));
  }

  async update(farmerId: number, plotId: number, body: any): Promise<FarmPlot> {
    const plot = await this.owned(farmerId, plotId);
    Object.assign(plot, this.plotFields(body || {}, true));
    return this.plots.save(plot);
  }

  async remove(farmerId: number, plotId: number): Promise<{ id: number }> {
    const plot = await this.owned(farmerId, plotId);
    if (plot.isDefault) throw new BadRequestException("The main plot cannot be deleted.");
    if (await this.plans.count({ where: { plotId } })) {
      throw new BadRequestException("This plot has crop plans, so it cannot be deleted.");
    }
    await this.plots.delete(plotId);
    return { id: plotId };
  }

  // ----- soil tests -----

  async listTests(farmerId: number, plotId?: number): Promise<SoilTest[]> {
    if (plotId) await this.owned(farmerId, plotId);
    return this.tests.find({
      where: plotId ? { plotId } : { farmerId },
      order: { testedOn: "DESC", id: "DESC" },
    });
  }

  /** The newest soil test of a plot, or null. */
  latestTest(plotId: number): Promise<SoilTest | null> {
    return this.tests.findOne({ where: { plotId }, order: { testedOn: "DESC", id: "DESC" } });
  }

  private testFields(body: any, partial: boolean): Partial<SoilTest> {
    const out: Partial<SoilTest> = {};
    if (!partial || body.testedOn !== undefined) {
      if (!isIsoDate(body.testedOn)) throw new BadRequestException("Enter the date of the soil test.");
      if (body.testedOn > todayIst()) throw new BadRequestException("The soil test date cannot be in the future.");
      out.testedOn = body.testedOn;
    }
    if (body.lab !== undefined) out.lab = text(body.lab, 120);
    if (body.method !== undefined) out.method = text(body.method, 120);
    for (const field of SOIL_FIELDS) {
      if (body[field] === undefined) continue;
      if (body[field] === null || body[field] === "") {
        (out as any)[field] = null;
        continue;
      }
      const value = Number(body[field]);
      const [min, max] = SOIL_LIMITS[field];
      if (!Number.isFinite(value) || value < min || value > max) {
        throw new BadRequestException(`${field} must be a number between ${min} and ${max}.`);
      }
      (out as any)[field] = value;
    }
    if (body.units !== undefined) {
      const units: Record<string, string> = {};
      for (const [k, v] of Object.entries(body.units || {})) {
        if (SOIL_FIELDS.includes(k as any) && text(v, 20)) units[k] = text(v, 20)!;
      }
      out.units = units;
    }
    if (body.micronutrients !== undefined) {
      const micro: Record<string, number> = {};
      for (const [k, v] of Object.entries(body.micronutrients || {})) {
        const name = text(k, 20);
        const value = Number(v);
        if (name && v !== "" && v !== null && Number.isFinite(value) && value >= 0) micro[name] = value;
      }
      out.micronutrients = micro;
    }
    if (!partial && SOIL_FIELDS.every((f) => out[f] === undefined || out[f] === null)) {
      throw new BadRequestException("Enter at least one soil test value.");
    }
    return out;
  }

  async createTest(farmerId: number, plotId: number, body: any): Promise<SoilTest> {
    await this.owned(farmerId, plotId);
    return this.tests.save(this.tests.create({ farmerId, plotId, units: {}, micronutrients: {}, ...this.testFields(body || {}, false) }));
  }

  async updateTest(farmerId: number, testId: number, body: any): Promise<SoilTest> {
    const test = await this.tests.findOne({ where: { id: testId } });
    if (!test || test.farmerId !== farmerId) throw new NotFoundException("Soil test not found");
    Object.assign(test, this.testFields(body || {}, true));
    return this.tests.save(test);
  }

  async removeTest(farmerId: number, testId: number): Promise<{ id: number }> {
    const test = await this.tests.findOne({ where: { id: testId } });
    if (!test || test.farmerId !== farmerId) throw new NotFoundException("Soil test not found");
    await this.tests.delete(testId);
    return { id: testId };
  }

  // ----- crop history -----

  historyFor(farmerId: number, plotId?: number): Promise<CropHistory[]> {
    return this.history.find({
      where: plotId ? { farmerId, plotId } : { farmerId },
      order: { harvestDate: "DESC", id: "DESC" },
    });
  }
}
