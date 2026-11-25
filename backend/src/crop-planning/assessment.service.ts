import { BadRequestException, Injectable, NotFoundException, Optional } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../users/entities/user.entity";
import { CropHistory, FarmPlot } from "./entities/plan.entities";
import { RefCrop, RefCropCalendar } from "./entities/reference.entities";
import {
  BudgetResult,
  PastCrop,
  PlanWarning,
  checkBudget,
  checkRotation,
  checkWater,
  rateSoil,
} from "./logic/checks";
import { formatWindow, todayIst, isIsoDate, addDays } from "./logic/dates";
import { CalendarRow, SeasonOption, lookupSeasons, placeKey } from "./logic/season";
import { NutrientCheck, SoilSummary, checkNutrientDrain, rateSoilEstimate } from "./logic/nutrients";
import { SowingCheck, checkSowingDate, nextOccurrence, seasonForDate, sowingRisks } from "./logic/sowing";
import { LandService } from "../common/land/land.service";
import { convertArea, roundArea } from "../common/land/land-area";
import { SOURCES } from "./reference/reference-data";
import { SoilEstimateService } from "./soil/soil-estimate.service";
import { generateTimeline } from "./logic/timeline";
import { PlotsService } from "./plots.service";
import { ReferenceService } from "./reference.service";

export interface AssessInput {
  cropId: string;
  plotId?: number;
  area?: number;
  budget?: number;
  sowingDate?: string;
  /** Only used where two seasons' windows both contain the sowing date. */
  season?: string;
  /** The plan being edited: its own allocation must not count against its new area. */
  planId?: number;
}

/** Seasons other than the regional calendar's, for crops with no verified calendar. */
export const UNVERIFIED_SEASONS = ["Kharif", "Rabi", "Zaid", "Summer", "Spring", "Autumn", "Adsali", "Suru", "Pre-seasonal"];

const publicCrop = (c: RefCrop) => ({
  id: c.id,
  name: c.name,
  aliases: c.aliases,
  family: c.family,
  nitrogenFixing: c.nitrogenFixing,
  durationMin: c.durationMin,
  durationMax: c.durationMax,
  waterNeedMin: c.waterNeedMin,
  waterNeedMax: c.waterNeedMax,
  droughtSensitivity: c.droughtSensitivity,
  hasStages: c.stages.length > 0,
  notes: c.notes,
  sources: c.sources,
});

const publicSeason = (s: SeasonOption) => ({
  season: s.season,
  level: s.level,
  provisional: s.provisional,
  /** The next time this season's window is open, from today: the sowing date picker allows only this range. */
  next: nextOccurrence(todayIst(), s.rows.map((r) => ({ start: r.sowStart, end: r.sowEnd }))),
  windows: s.rows.map((r) => ({
    start: r.sowStart,
    end: r.sowEnd,
    label: formatWindow(r.sowStart, r.sowEnd),
    durationText: r.durationText,
    waterRegime: r.waterRegime,
    variety: r.variety,
    note: r.note,
    districts: r.districts,
    source: { title: r.sourceTitle, url: r.sourceUrl, verifiedOn: r.verifiedOn ?? null },
  })),
});

const toRow = (r: RefCropCalendar): CalendarRow => ({ ...r });

const windowsOf = (s: SeasonOption) => s.rows.map((r) => ({ start: r.sowStart, end: r.sowEnd }));

/** "Rabi (October – December)" or "Kharif (June – July), Rabi (October – November)". */
const seasonList = (seasons: SeasonOption[]) =>
  seasons.map((s) => `${s.season} (${s.rows.map((r) => formatWindow(r.sowStart, r.sowEnd)).join(" or ")})`).join(", ");

@Injectable()
export class AssessmentService {
  constructor(
    private readonly reference: ReferenceService,
    private readonly plots: PlotsService,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(CropHistory) private readonly history: Repository<CropHistory>,
    private readonly land: LandService,
    @Optional() private readonly soilEstimates?: SoilEstimateService,
  ) {}

  /** The plot's latest soil test; without one, an estimate for the farm's location. */
  async soilFor(farmer: User, latestTest: any, ranges: any[]): Promise<SoilSummary> {
    if (latestTest) return { ...rateSoil(latestTest, ranges), source: "test", estimate: null };
    const unknown = (extra?: string): SoilSummary => {
      const base = rateSoil(null, ranges);
      if (extra) base.warnings = base.warnings.map((w) => (w.code === "SOIL_UNKNOWN" ? { ...w, message: `${w.message} ${extra}` } : w));
      return { ...base, source: null, estimate: null };
    };
    if (!this.soilEstimates) return unknown();
    const found = await this.soilEstimates.forFarmer(farmer);
    if (found.status !== "ok") return unknown(found.message);
    return rateSoilEstimate(found.values, ranges, SOURCES.soilgrids);
  }

  /**
   * Legumes for this farm: ones that can be sown instead on the same date, and
   * ones to sow after this crop is harvested (TNAU: non-legumes should be
   * followed by legumes). Only crops with a crop-calendar window are listed.
   */
  async legumeOptions(crop: RefCrop, crops: RefCrop[], place: { state: string | null; district: string | null }, sowingDate: string | null, windowEnd: string | null) {
    const all = await this.reference.calendars();
    const legumes = crops.filter((c) => c.nitrogenFixing === true && c.id !== crop.id);
    const today = todayIst();
    const seasonsOf = (c: RefCrop) =>
      lookupSeasons(all.filter((r) => r.cropId === c.id).map(toRow), place).seasons.map((o) => ({
        season: o.season,
        windows: windowsOf(o),
      }));

    const instead = [];
    for (const c of legumes) {
      const seasons = seasonsOf(c);
      if (!seasons.length) continue;
      if (sowingDate) {
        const pick = seasonForDate(sowingDate, seasons, null, today);
        if (pick.check.status !== "within") continue;
        const s = seasons.find((o) => o.season === pick.season)!;
        instead.push({ id: c.id, name: c.name, season: pick.season, window: s.windows.map((w) => formatWindow(w.start, w.end)).join(" or ") });
      }
    }

    // After the harvest: the FAO growing period when known, else the end of this crop's sowing window.
    const after = sowingDate && crop.durationMax ? addDays(sowingDate, crop.durationMax) : windowEnd ?? sowingDate;
    const afterBasis = sowingDate && crop.durationMax ? "expected harvest (FAO growing period)" : "end of the sowing window (harvest date not known)";
    const nextCrops = [];
    if (after) {
      for (const c of legumes) {
        let best: { season: string; start: string; end: string } | null = null;
        for (const s of seasonsOf(c)) {
          const occ = nextOccurrence(after, s.windows);
          if (occ && occ.start <= addDays(after, 365) && (!best || occ.start < best.start)) best = { season: s.season, ...occ };
        }
        if (best) nextCrops.push({ id: c.id, name: c.name, ...best, durationMin: c.durationMin, durationMax: c.durationMax });
      }
      nextCrops.sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
    }
    return { instead, next: { after, afterBasis, crops: nextCrops.slice(0, 5) } };
  }

  async place(farmerId: number) {
    const farmer = await this.users.findOne({ where: { id: farmerId } });
    if (!farmer) throw new NotFoundException("Farmer not found");
    const loc = farmer.farmerProfile?.location ?? {};
    return {
      farmer,
      place: { state: loc.state || null, district: loc.district || null, villageTown: loc.villageTown || null },
    };
  }

  async plotFor(farmerId: number, plotId?: number): Promise<FarmPlot> {
    const plots = await this.plots.list(farmerId);
    if (!plotId) return plots[0];
    return this.plots.owned(farmerId, Number(plotId));
  }

  /**
   * The land figures the area field shows beside it: the registered landholding,
   * what the farmer's other live crops already take, and what is left. Reported in
   * the plot's unit, which is the unit the form works in.
   */
  private async landSummary(farmerId: number, plot: FarmPlot, planId?: number) {
    const land = await this.land.allocation(farmerId, { planId });
    if (!land.registered) return null;
    const total = convertArea(land.registered.area, land.registered.unit, plot.areaUnit);
    const allocated = convertArea(land.allocated, land.registered.unit, plot.areaUnit);
    if (total === null || allocated === null) {
      return { total: land.registered.area, allocated: land.allocated, remaining: land.remaining, unit: land.registered.unit };
    }
    return {
      total: roundArea(total),
      allocated: roundArea(allocated),
      remaining: roundArea(Math.max(total - allocated, 0)),
      unit: plot.areaUnit,
    };
  }

  /** Past crops on the plot: completed plans and legacy crops first; the free-text profile list as a last resort. */
  async pastCrops(farmer: User, plot: FarmPlot, crops: RefCrop[]): Promise<PastCrop[]> {
    const familyOf = (name: string, refId?: string | null) => {
      const key = placeKey(name);
      const found =
        crops.find((c) => c.id === refId) ??
        crops.find((c) => placeKey(c.name) === key || c.aliases.some((a) => placeKey(a) === key));
      return found?.family ?? null;
    };
    const rows = await this.history.find({ where: { farmerId: farmer.id, plotId: plot.id } });
    const past: PastCrop[] = rows.map((h) => ({
      cropName: h.cropName,
      family: h.family ?? familyOf(h.cropName, h.refCropId),
      sowingDate: h.sowingDate,
      harvestDate: h.harvestDate,
      source: h.source,
    }));
    if (past.length || !plot.isDefault) return past;
    const listed = String(farmer.farmerProfile?.pastCropsGrown ?? "")
      .split(/[,;/\n]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);
    return listed.map((name) => ({ cropName: name, family: familyOf(name), sowingDate: null, harvestDate: null, source: "profile" as const }));
  }

  /** Every check for one crop on one plot. The same function runs for preview, save and submit. */
  async evaluate(farmerId: number, input: AssessInput) {
    if (!input?.cropId) throw new BadRequestException("Choose a crop.");
    const crop = await this.reference.crop(String(input.cropId));
    const { farmer, place } = await this.place(farmerId);
    const plot = await this.plotFor(farmerId, input.plotId);
    const [calendars, rules, ranges, costs, crops, datasetVersion, latestTest] = await Promise.all([
      this.reference.calendars(crop.id),
      this.reference.rotationRules(),
      this.reference.soilRanges(),
      this.reference.costs(crop.id),
      this.reference.crops(),
      this.reference.version(),
      this.plots.latestTest(plot.id),
    ]);

    const area = input.area === undefined || input.area === null ? null : Number(input.area);
    const budget = input.budget === undefined || input.budget === null ? null : Number(input.budget);
    if (area !== null && (!Number.isFinite(area) || area <= 0)) throw new BadRequestException("Cultivation area must be greater than 0.");
    if (budget !== null && (!Number.isFinite(budget) || budget < 0)) throw new BadRequestException("Budget must be 0 or more.");

    // The crops of a farmer share one landholding: what is left after their other
    // live crops caps this one, which in turn can never exceed the plot itself.
    if (area !== null && plot.area && area > Number(plot.area)) {
      throw new BadRequestException(`The plot "${plot.name}" is only ${plot.area} ${plot.areaUnit}.`);
    }
    if (area !== null) await this.land.assertFits(farmerId, area, plot.areaUnit, { planId: input.planId });

    const warnings: PlanWarning[] = [];
    const verification: string[] = [];

    // Season and sowing date. The farmer gives only the date; the season is
    // the crop-calendar season whose sowing window contains it.
    const lookup = lookupSeasons(calendars.map(toRow), place);
    let selected: SeasonOption | null = null;
    let season: string | null = null;
    let seasonVerified = false;
    let matching: string[] = [];
    let sowing: (SowingCheck & { risks: string[] }) | null = null;
    if (lookup.seasons.length) {
      if (input.sowingDate) {
        const pick = seasonForDate(
          input.sowingDate,
          lookup.seasons.map((o) => ({ season: o.season, windows: windowsOf(o) })),
          input.season,
        );
        if (pick.check.status === "invalid") throw new BadRequestException(pick.check.message);
        selected = lookup.seasons.find((o) => o.season === pick.season) ?? null;
        matching = pick.matching;
        sowing = { ...pick.check, risks: sowingRisks(pick.check.status) };
        if (pick.check.status === "early" || pick.check.status === "late") {
          const only = lookup.seasons.length === 1 ? "only " : "";
          warnings.push({
            code: "SOWING_OUTSIDE_WINDOW",
            level: "warning",
            title: `Wrong sowing date for ${crop.name}`,
            message: `${crop.name} is sown ${only}in ${seasonList(lookup.seasons)}. ${pick.check.message}`,
            details: sowing.risks,
            requiresReason: true,
            source: selected ? { title: selected.rows[0].sourceTitle, url: selected.rows[0].sourceUrl } : null,
          });
          verification.push("Sowing date is outside every sowing window of the crop calendar.");
        }
      } else if (lookup.locked) selected = lookup.seasons[0];
      season = selected?.season ?? null;
      seasonVerified = Boolean(selected && !selected.provisional);
      if (selected?.provisional) verification.push("Season comes from a provisional calendar.");
    } else {
      if (input.season && !UNVERIFIED_SEASONS.includes(input.season)) {
        throw new BadRequestException(`Choose one of: ${UNVERIFIED_SEASONS.join(", ")}.`);
      }
      season = input.season ?? null;
      warnings.push({
        code: "SEASON_UNVERIFIED",
        level: "warning",
        title: "No crop calendar",
        message: lookup.note ?? "This crop has no sowing calendar.",
        requiresReason: false,
      });
      verification.push("No crop calendar for this crop.");
      if (input.sowingDate) {
        const check = checkSowingDate(input.sowingDate, []);
        if (check.status === "invalid") throw new BadRequestException(check.message);
        sowing = { ...check, risks: [] };
      }
    }
    if (lookup.note && lookup.seasons.length) {
      warnings.push({ code: "SEASON_NOTE", level: "info", title: "About the season list", message: lookup.note, requiresReason: false });
    }

    const windowRow =
      selected && sowing?.window
        ? selected.rows.find((r) => sowing!.window!.start.endsWith(r.sowStart)) ?? selected.rows[0]
        : selected?.rows[0] ?? null;

    // Rotation
    const past = await this.pastCrops(farmer, plot, crops);
    const rotation = checkRotation(crop, past, rules, input.sowingDate && isIsoDate(input.sowingDate) ? input.sowingDate : todayIst());
    warnings.push(...rotation.warnings);
    if (rotation.status === "caution") verification.push("Crop rotation warning.");

    // Soil (test, else an estimate for the farm's location) and nutrients
    const soil = await this.soilFor(farmer, latestTest, ranges);
    warnings.push(...soil.warnings);
    const nutrients: NutrientCheck = checkNutrientDrain(crop, soil, SOURCES.tnauCropSelect);
    warnings.push(...nutrients.warnings);
    let legumes: Awaited<ReturnType<AssessmentService["legumeOptions"]>> | null = null;
    if (nutrients.status === "drain") {
      verification.push("Crop draws down nutrients the soil is low in.");
      legumes = await this.legumeOptions(crop, crops, place, input.sowingDate ?? null, sowing?.window?.end ?? null);
    }

    // Water, budget
    const water = checkWater(crop, plot.irrigation, windowRow?.waterRegime ?? null);
    warnings.push(...water.warnings);
    if (water.status === "caution") verification.push("Water availability warning.");
    let budgetResult: BudgetResult | null = null;
    if (budget !== null && area !== null) {
      budgetResult = checkBudget(budget, area, plot.areaUnit, place.state, costs);
      warnings.push(...budgetResult.warnings);
      if (budgetResult.status === "shortfall") verification.push("Budget is below the estimated cost.");
    }
    if (crop.durationMin === null) {
      warnings.push({
        code: "CROP_LIMITED_DATA",
        level: "warning",
        title: "Limited reference data",
        message: crop.notes ?? `There is little verified data for ${crop.name}.`,
        requiresReason: false,
      });
      verification.push("Crop has limited reference data.");
    }

    let alternatives: Array<{ id: string; name: string; family: string | null }> = [];
    if (rotation.status === "caution") {
      const all = await this.reference.calendars();
      const regional = new Set(
        crops
          .filter((c) => c.id !== crop.id && c.family !== crop.family)
          .filter((c) => lookupSeasons(all.filter((r) => r.cropId === c.id).map(toRow), place).seasons.length)
          .map((c) => c.id),
      );
      alternatives = crops.filter((c) => regional.has(c.id)).map((c) => ({ id: c.id, name: c.name, family: c.family }));
    }

    return {
      datasetVersion,
      crop: publicCrop(crop),
      refCrop: crop,
      plot,
      land: await this.landSummary(farmerId, plot, input.planId),
      place,
      seasons: {
        level: lookup.level,
        locked: lookup.locked,
        /** Seasons whose window contains the sowing date; the farmer may choose only when there are two. */
        matching,
        note: lookup.note,
        options: lookup.seasons.map(publicSeason),
        unverifiedChoices: lookup.seasons.length ? [] : UNVERIFIED_SEASONS,
      },
      season,
      seasonVerified,
      window: windowRow
        ? { start: windowRow.sowStart, end: windowRow.sowEnd, durationText: windowRow.durationText, waterRegime: windowRow.waterRegime }
        : null,
      sowing,
      rotation,
      soil,
      nutrients,
      /** Legumes to sow instead (same date) and after this crop's harvest; only when the soil is low and the crop is not a legume. */
      soilAlternatives: legumes,
      water,
      budget: budgetResult,
      warnings,
      needsVerification: verification.length > 0,
      verificationReasons: verification,
      alternatives,
    };
  }

  /** What the API returns: everything except the raw entity rows. */
  async assess(farmerId: number, input: AssessInput) {
    const { refCrop: _crop, ...result } = await this.evaluate(farmerId, input);
    return result;
  }

  /** Assessment plus the generated timeline, for the preview before submitting. */
  async preview(farmerId: number, input: AssessInput) {
    const evaluated = await this.evaluate(farmerId, input);
    if (!input.sowingDate) throw new BadRequestException("Choose a sowing date to build the timeline.");
    const timeline = this.buildTimeline(evaluated, input.sowingDate);
    const { refCrop: _crop, ...assessment } = evaluated;
    return { assessment, timeline };
  }

  buildTimeline(evaluated: Awaited<ReturnType<AssessmentService["evaluate"]>>, sowingDate: string) {
    return generateTimeline({
      crop: evaluated.refCrop,
      sowingDate,
      durationText: evaluated.window?.durationText ?? null,
      irrigation: evaluated.plot.irrigation,
      hasSoilTest: evaluated.soil.status === "rated",
      sameFamilyRotation: evaluated.rotation.status === "caution",
      costComponents: evaluated.budget?.breakdown ?? [],
    });
  }

  /** Top crops for the plot, scored only on the checks that have data. */
  async recommend(farmerId: number, input: { plotId?: number; sowingDate?: string; area?: number; budget?: number }) {
    const { farmer, place } = await this.place(farmerId);
    const plot = await this.plotFor(farmerId, input.plotId);
    const date = input.sowingDate && isIsoDate(input.sowingDate) ? input.sowingDate : null;
    const [crops, calendars, rules, version, ranges, latestTest] = await Promise.all([
      this.reference.crops(),
      this.reference.calendars(),
      this.reference.rotationRules(),
      this.reference.version(),
      this.reference.soilRanges(),
      this.plots.latestTest(plot.id),
    ]);
    const soil = await this.soilFor(farmer, latestTest, ranges);
    const past = await this.pastCrops(farmer, plot, crops);
    const area = Number(input.area);
    const budget = Number(input.budget);
    const today = todayIst();

    const scored = [];
    let withoutCalendar = 0;
    for (const crop of crops) {
      const lookup = lookupSeasons(calendars.filter((r) => r.cropId === crop.id).map(toRow), place);
      if (!lookup.seasons.length) {
        withoutCalendar++;
        continue;
      }
      const checks: Array<{ key: string; label: string; result: "pass" | "fail" | "unknown"; detail: string }> = [];

      // Season: the intended date, or the next 60 days when no date is given.
      let bestSeason = lookup.seasons[0];
      let seasonPass = false;
      let seasonDetail = "";
      for (const s of lookup.seasons) {
        const windows = s.rows.map((r) => ({ start: r.sowStart, end: r.sowEnd }));
        const probe = date ?? today;
        const check = checkSowingDate(probe, windows, today);
        const soon = !date && check.status === "early" && check.daysOff <= 60;
        if (check.status === "within" || soon) {
          bestSeason = s;
          seasonPass = true;
          seasonDetail = `${s.season}: ${check.status === "within" ? "date is in the window" : `window opens in ${check.daysOff} days`}`;
          break;
        }
      }
      if (!seasonPass) {
        seasonDetail = date
          ? `Your date is outside every ${crop.name} sowing window`
          : `No ${crop.name} sowing window is open now or opens in the next 60 days`;
      }
      checks.push({ key: "season", label: "Sowing window (crop calendar)", result: seasonPass ? "pass" : "fail", detail: seasonDetail });

      const rotation = checkRotation(crop, past, rules, date ?? today);
      checks.push({
        key: "rotation",
        label: "Crop rotation",
        result: rotation.status === "ok" ? "pass" : rotation.status === "caution" ? "fail" : "unknown",
        detail:
          rotation.status === "caution"
            ? `Same family (${crop.family}) grown recently`
            : rotation.status === "ok"
              ? rotation.notes[0] ?? "Different family"
              : rotation.warnings[0]?.message ?? "Not enough history",
      });

      const row = bestSeason.rows[0];
      const water = checkWater(crop, plot.irrigation, row.waterRegime);
      checks.push({
        key: "water",
        label: "Water availability",
        result: water.status === "ok" ? "pass" : water.status === "caution" ? "fail" : "unknown",
        detail: water.warnings[0]?.message ?? water.summary,
      });

      let cost: BudgetResult | null = null;
      if (Number.isFinite(area) && area > 0 && Number.isFinite(budget) && budget >= 0) {
        cost = checkBudget(budget, area, plot.areaUnit, place.state, await this.reference.costs(crop.id));
      }
      checks.push({
        key: "budget",
        label: "Budget",
        result: !cost || cost.status === "unavailable" ? "unknown" : cost.status === "ok" ? "pass" : "fail",
        detail: !cost ? "Enter area and budget to check" : cost.status === "unavailable" ? "No sourced cost data" : cost.warnings[0]?.message ?? "Budget covers the estimate",
      });
      const nutrients = checkNutrientDrain(crop, soil, SOURCES.tnauCropSelect);
      checks.push({
        key: "nutrients",
        label: "Soil nutrients",
        result: nutrients.status === "drain" ? "fail" : nutrients.status === "unknown" ? "unknown" : nutrients.low.length ? "pass" : "unknown",
        detail: nutrients.summary,
      });
      checks.push({ key: "soil", label: "Soil pH suitability", result: "unknown", detail: "No sourced crop pH ranges yet" });

      const known = checks.filter((c) => c.result !== "unknown");
      const passed = known.filter((c) => c.result === "pass").length;
      scored.push({
        crop: publicCrop(crop),
        season: bestSeason.season,
        window: publicSeason(bestSeason).windows[0],
        checks,
        passed,
        known: known.length,
        score: `${passed} of ${known.length} checks passed${checks.length - known.length ? ` (${checks.length - known.length} without data)` : ""}`,
        waterNeed: crop.waterNeedMin !== null ? `${crop.waterNeedMin}–${crop.waterNeedMax} mm` : null,
        duration: crop.durationMin !== null ? `${crop.durationMin}–${crop.durationMax} days` : row.durationText,
        estimatedCost: cost?.estimate ?? null,
        expectedYield: null,
        risks: [...rotation.warnings, ...water.warnings, ...nutrients.warnings, ...(cost?.warnings ?? [])].filter((w) => w.level === "warning").map((w) => w.title),
        seasonPass,
      });
    }
    scored.sort(
      (a, b) =>
        Number(b.seasonPass) - Number(a.seasonPass) ||
        b.passed - a.passed ||
        b.known - a.known ||
        a.crop.name.localeCompare(b.crop.name),
    );
    const top = scored.filter((s) => s.seasonPass).slice(0, 5);
    let note: string | null = null;
    if (!place.state) note = "Add your farm's state and district in your profile to get recommendations.";
    else if (!scored.length) note = "No crop in the reference data has a sowing calendar yet.";
    else if (top.length < 3) {
      note = `Only ${top.length} crop${top.length === 1 ? "" : "s"} in the crop calendar can be sown ${date ? "on that date" : "in the next 60 days"}.`;
    }
    return {
      datasetVersion: version,
      place,
      soil: { source: soil.source, status: soil.status, ratings: soil.ratings },
      plot: { id: plot.id, name: plot.name, irrigation: plot.irrigation },
      recommendations: top.map(({ seasonPass: _s, ...rest }) => rest),
      considered: scored.length,
      withoutCalendar,
      note,
      basis:
        "Crops are listed only when the crop calendar has a sowing window for the date (or the next 60 days). Each one is scored on the checks that have data; checks without data are shown but not counted. Yield and profit are not shown: there is no sourced data for them yet.",
      generatedFor: date ?? `${today} to ${addDays(today, 60)}`,
    };
  }
}
