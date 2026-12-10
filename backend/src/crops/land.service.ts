// Plots, soil tests and the farm's own facts. Every method takes the owning farmer's id.
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { FarmLocation, FarmerProfile } from '../farmer/farmer.entity';
import { CropPlan, Plot, SoilEstimate, SoilTest } from './crops.entity';
import { PlotDto, SoilTestDto } from './crops.dto';
import { rateSoil } from './logic/checks';
import { toHectares } from './logic/checks';
import { todayIst } from './logic/dates';
import { rateSoilEstimate, SoilSummary } from './logic/nutrients';
import { SOURCES } from './logic/reference-data';
import { SOIL_RANGES } from './reference';
import { parseSoilGrids } from './weather/soilgrids';

// A plan holds land from the moment the supervisor has it until the crop ends.
export const HOLDS_LAND = ['pending_supervisor', 'changes_requested', 'pending_farmer', 'revision_requested', 'cancellation_requested', 'active'];
const round = (n: number) => Math.round(n * 100) / 100;
const SOILGRIDS = 'https://rest.isric.org/soilgrids/v2.0/properties/query';

@Injectable()
export class LandService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async farm(farmerId: number) {
    const [profile, location] = await Promise.all([
      this.db.manager.findOneBy(FarmerProfile, { userId: farmerId }),
      this.db.manager.findOneBy(FarmLocation, { farmerId }),
    ]);
    return { profile, location, place: { state: location?.state ?? null, district: location?.district ?? null } };
  }

  // The main plot is created from the profile the first time it is needed.
  async plots(farmerId: number): Promise<Plot[]> {
    const repo = this.db.getRepository(Plot);
    const find = () => repo.find({ where: { farmerId }, order: { isDefault: 'DESC', id: 'ASC' } });
    let plots = await find();
    if (!plots.length) {
      const { profile } = await this.farm(farmerId);
      await repo.createQueryBuilder().insert().orIgnore().values({
        farmerId, name: 'Main farm', area: null, areaUnit: profile?.farmAreaUnit ?? 'Acres',
        soilType: profile?.soilType ?? null, irrigation: profile?.irrigationSource ?? null, isDefault: true,
      }).execute();
      plots = await find();
    }
    return plots;
  }

  async plot(farmerId: number, plotId?: number): Promise<Plot> {
    const plots = await this.plots(farmerId);
    const plot = plotId ? plots.find((p) => p.id === Number(plotId)) : plots[0];
    if (!plot) throw new NotFoundException('Plot not found');
    return plot;
  }

  /** The plot's size in its own unit: the main plot is the registered landholding. */
  async plotArea(plot: Plot): Promise<number | null> {
    if (plot.area) return plot.area;
    const { profile } = await this.farm(plot.farmerId);
    return profile?.farmArea ?? null;
  }

  async allocation(farmerId: number, exceptPlanId = 0) {
    const { profile } = await this.farm(farmerId);
    const unit = profile?.farmAreaUnit ?? 'Acres';
    const plans = (await this.db.manager.findBy(CropPlan, { farmerId, status: In(HOLDS_LAND) })).filter((p) => p.id !== exceptPlanId);
    // Bigha differs between states and is not converted, so such areas only add up in their own unit.
    const inUnit = (area: number, from: string) => from === unit ? area : (toHectares(area, from) ?? 0) / (toHectares(1, unit) ?? 1);
    const allocated = round(plans.reduce((sum, p) => sum + inUnit(p.area, p.areaUnit), 0));
    const total = profile?.farmArea ?? null;
    return { total, unit, allocated, remaining: total === null ? null : round(Math.max(total - allocated, 0)), plans: plans.map((p) => ({ id: p.id, plotId: p.plotId, cropName: p.cropName, area: p.area, areaUnit: p.areaUnit })) };
  }

  async assertFits(farmerId: number, plot: Plot, area: number, planId = 0) {
    const size = await this.plotArea(plot);
    const land = await this.allocation(farmerId, planId);
    const onPlot = land.plans.filter((p) => p.plotId === plot.id).reduce((sum, p) => sum + p.area, 0);
    if (size && area + onPlot > size + 0.001) {
      throw new BadRequestException(`"${plot.name}" is ${size} ${plot.areaUnit} and ${round(onPlot)} is already planted or planned.`);
    }
    if (land.total !== null && plot.areaUnit === land.unit && area > land.remaining! + 0.001) {
      throw new BadRequestException(`Only ${land.remaining} ${land.unit} of your ${land.total} ${land.unit} is free.`);
    }
  }

  private async plotValues(farmerId: number, dto: PlotDto) {
    const { profile } = await this.farm(farmerId);
    if (profile?.farmArea && dto.areaUnit === profile.farmAreaUnit && dto.area > profile.farmArea) {
      throw new BadRequestException(`A plot cannot be larger than your farm (${profile.farmArea} ${profile.farmAreaUnit}).`);
    }
    return { name: dto.name, area: dto.area, areaUnit: dto.areaUnit, soilType: dto.soilType || null, irrigation: dto.irrigation || null };
  }

  async addPlot(farmerId: number, dto: PlotDto) {
    await this.plots(farmerId);
    return this.db.getRepository(Plot).save({ farmerId, isDefault: false, ...(await this.plotValues(farmerId, dto)) });
  }

  async editPlot(farmerId: number, id: number, dto: PlotDto) {
    const plot = await this.plot(farmerId, id);
    const values = await this.plotValues(farmerId, dto);
    // The main plot keeps following the registered farm size.
    return this.db.getRepository(Plot).save({ ...plot, ...values, ...(plot.isDefault && { area: null, areaUnit: plot.areaUnit }) });
  }

  async removePlot(farmerId: number, id: number) {
    const plot = await this.plot(farmerId, id);
    if (plot.isDefault) throw new BadRequestException('The main plot cannot be deleted.');
    if (await this.db.manager.existsBy(CropPlan, { plotId: plot.id })) throw new BadRequestException('This plot has crop plans, so it cannot be deleted.');
    await this.db.manager.delete(Plot, { id: plot.id });
    return { id: plot.id };
  }

  tests(farmerId: number) {
    return this.db.manager.find(SoilTest, { where: { farmerId }, order: { testedOn: 'DESC', id: 'DESC' } });
  }
  latestTest(plotId: number) {
    return this.db.manager.findOne(SoilTest, { where: { plotId }, order: { testedOn: 'DESC', id: 'DESC' } });
  }

  async saveTest(farmerId: number, dto: SoilTestDto, plotId?: number, testId?: number) {
    const existing = testId ? await this.db.manager.findOneBy(SoilTest, { id: testId, farmerId }) : null;
    if (testId && !existing) throw new NotFoundException('Soil test not found');
    const plot = await this.plot(farmerId, existing?.plotId ?? plotId);
    if (dto.testedOn > todayIst()) throw new BadRequestException('The soil test date cannot be in the future.');
    const values = { ph: dto.ph ?? null, organicCarbon: dto.organicCarbon ?? null, nitrogen: dto.nitrogen ?? null, phosphorus: dto.phosphorus ?? null, potassium: dto.potassium ?? null };
    if (Object.values(values).every((v) => v === null)) throw new BadRequestException('Enter at least one soil test value.');
    return this.db.getRepository(SoilTest).save({ ...existing, farmerId, plotId: plot.id, testedOn: dto.testedOn, lab: dto.lab || null, ...values });
  }

  async removeTest(farmerId: number, id: number) {
    const done = await this.db.manager.delete(SoilTest, { id, farmerId });
    if (!done.affected) throw new NotFoundException('Soil test not found');
    return { id };
  }

  rate(test: SoilTest | null) {
    return rateSoil(test && { ...test, units: {} }, SOIL_RANGES);
  }

  /** The plot's latest test; without one, an estimate for the farm's position. */
  async soil(farmerId: number, plot: Plot): Promise<SoilSummary> {
    const test = await this.latestTest(plot.id);
    if (test) return { ...this.rate(test), source: 'test', estimate: null };
    const unknown: SoilSummary = { ...this.rate(null), source: null, estimate: null };
    const found = await this.estimate(farmerId);
    if (!found || found.status !== 'ok') return unknown;
    return rateSoilEstimate({
      ph: found.ph, organicCarbon: found.organicCarbon, totalNitrogen: found.totalNitrogen,
      latitude: 0, longitude: 0, precision: 'farm', fetchedAt: found.fetchedAt.toISOString().slice(0, 10),
    }, SOIL_RANGES, SOURCES.soilgrids);
  }

  // One lookup per farm position, kept in the database.
  private async estimate(farmerId: number): Promise<SoilEstimate | null> {
    const base = process.env.SOILGRIDS_URL ?? SOILGRIDS;
    const { location } = await this.farm(farmerId);
    if (!location || base === 'off') return null;
    const position = `${location.latitude.toFixed(3)},${location.longitude.toFixed(3)}`;
    const cached = await this.db.manager.findOneBy(SoilEstimate, { farmerId });
    if (cached?.position === position) return cached;
    try {
      const query = new URLSearchParams({ lon: location.longitude.toFixed(3), lat: location.latitude.toFixed(3), value: 'mean' });
      for (const p of ['phh2o', 'soc', 'nitrogen']) query.append('property', p);
      for (const d of ['0-5cm', '5-15cm']) query.append('depth', d);
      const response = await fetch(`${base}?${query}`, { signal: AbortSignal.timeout(6000) });
      if (!response.ok) return null;
      const values = parseSoilGrids(await response.json());
      const status = values.ph === null && values.organicCarbon === null ? 'no_data' : 'ok';
      return await this.db.getRepository(SoilEstimate).save({ farmerId, position, status, ...values, fetchedAt: new Date() });
    } catch {
      return null; // Tried again next time; the soil simply shows as unknown.
    }
  }
}
