// Every check for one crop on one plot. The same code runs for preview, save, submit and ranking.
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CropHistory, Plot } from './crops.entity';
import { LandService } from './land.service';
import { BudgetResult, checkBudget, checkRotation, checkWater, PastCrop, PlanWarning } from './logic/checks';
import { addDays, formatWindow, isIsoDate, todayIst } from './logic/dates';
import { checkNutrientDrain, SoilSummary } from './logic/nutrients';
import { SOURCES } from './logic/reference-data';
import { lookupSeasons, placeKey, SeasonOption } from './logic/season';
import { checkSowingDate, nextOccurrence, seasonForDate, SowingCheck, sowingRisks } from './logic/sowing';
import { generateTimeline } from './logic/timeline';
import { CALENDARS, costsFor, cropById, CROPS, RefCrop, ROTATION, VERSION } from './reference';

export interface AssessInput {
  cropId: string;
  plotId?: number;
  area?: number;
  budget?: number;
  sowingDate?: string;
  season?: string;
  planId?: number;
}
type Place = { state: string | null; district: string | null };

/** Choices for crops that have no verified calendar. */
export const UNVERIFIED_SEASONS = ['Kharif', 'Rabi', 'Zaid', 'Summer', 'Spring', 'Autumn', 'Adsali', 'Suru', 'Pre-seasonal'];

const seasonsFor = (cropId: string, place: Place) => lookupSeasons(CALENDARS.filter((r) => r.cropId === cropId), place);
const windowsOf = (s: SeasonOption) => s.rows.map((r) => ({ start: r.sowStart, end: r.sowEnd }));
const seasonList = (seasons: SeasonOption[]) => seasons.map((s) => `${s.season} (${s.rows.map((r) => formatWindow(r.sowStart, r.sowEnd)).join(' or ')})`).join(', ');
export const publicSeason = (s: SeasonOption) => ({
  season: s.season,
  provisional: s.provisional,
  next: nextOccurrence(todayIst(), windowsOf(s)),
  windows: s.rows.map((r) => ({ start: r.sowStart, end: r.sowEnd, label: formatWindow(r.sowStart, r.sowEnd), source: r.sourceTitle })),
});
export const catalogueFor = (place: Place) => CROPS.map((crop) => {
  const lookup = seasonsFor(crop.id, place);
  return { ...crop, stages: undefined, seasons: lookup.seasons.map(publicSeason) };
});

@Injectable()
export class AssessmentService {
  constructor(@InjectDataSource() private readonly db: DataSource, private readonly land: LandService) {}

  // Completed crops on the plot first; the farmer's own list of past crops only for the main plot.
  private async pastCrops(farmerId: number, plot: Plot, listed: string | null): Promise<PastCrop[]> {
    const familyOf = (name: string) => CROPS.find((c) => [c.name, ...c.aliases].some((a) => placeKey(a) === placeKey(name)))?.family ?? null;
    const rows = await this.db.manager.findBy(CropHistory, { farmerId, plotId: plot.id });
    if (rows.length || !plot.isDefault) {
      return rows.map((h) => ({ cropName: h.cropName, family: h.family ?? familyOf(h.cropName), sowingDate: h.sowingDate, harvestDate: h.harvestDate, source: 'plan' as const }));
    }
    return (listed ?? '').split(/[,;/\n]+/).map((s) => s.trim()).filter(Boolean).slice(0, 5)
      .map((name) => ({ cropName: name, family: familyOf(name), sowingDate: null, harvestDate: null, source: 'profile' as const }));
  }

  // Legumes to sow instead on the same date, and ones to follow this crop's harvest.
  private legumes(crop: RefCrop, place: Place, sowingDate: string | null, windowEnd: string | null) {
    const options = CROPS.filter((c) => c.nitrogenFixing === true && c.id !== crop.id)
      .map((c) => ({ crop: c, seasons: seasonsFor(c.id, place).seasons.map((o) => ({ season: o.season, windows: windowsOf(o) })) }))
      .filter((o) => o.seasons.length);
    const instead = !sowingDate ? [] : options.flatMap(({ crop: c, seasons }) => {
      const pick = seasonForDate(sowingDate, seasons, null);
      return pick.check.status === 'within' ? [{ id: c.id, name: c.name, season: pick.season }] : [];
    });
    const after = sowingDate && crop.durationMax ? addDays(sowingDate, crop.durationMax) : windowEnd ?? sowingDate;
    const next = !after ? [] : options.flatMap(({ crop: c, seasons }) => {
      const found = seasons.flatMap((s) => { const occ = nextOccurrence(after, s.windows); return occ ? [{ season: s.season, ...occ }] : []; })
        .filter((o) => o.start <= addDays(after, 365)).sort((a, b) => a.start.localeCompare(b.start))[0];
      return found ? [{ id: c.id, name: c.name, ...found }] : [];
    }).sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name)).slice(0, 5);
    return { instead, next: { after, crops: next } };
  }

  async evaluate(farmerId: number, input: AssessInput) {
    const crop = cropById(input.cropId);
    const { profile, place } = await this.land.farm(farmerId);
    const plot = await this.land.plot(farmerId, input.plotId);
    const area = input.area ?? null;
    const budget = input.budget ?? null;
    if (area !== null) await this.land.assertFits(farmerId, plot, area, input.planId);

    const warnings: PlanWarning[] = [];
    const verification: string[] = [];
    // The farmer gives a sowing date; the season is the calendar window that contains it.
    const lookup = seasonsFor(crop.id, place);
    let selected: SeasonOption | null = null;
    let season: string | null = null;
    let seasonVerified = false;
    let sowing: (SowingCheck & { risks: string[] }) | null = null;
    if (lookup.seasons.length) {
      if (input.sowingDate) {
        const pick = seasonForDate(input.sowingDate, lookup.seasons.map((o) => ({ season: o.season, windows: windowsOf(o) })), input.season);
        if (pick.check.status === 'invalid') throw new BadRequestException(pick.check.message);
        selected = lookup.seasons.find((o) => o.season === pick.season) ?? null;
        sowing = { ...pick.check, risks: sowingRisks(pick.check.status) };
        if (pick.check.status === 'early' || pick.check.status === 'late') {
          warnings.push({
            code: 'SOWING_OUTSIDE_WINDOW', level: 'warning', title: `Wrong sowing date for ${crop.name}`,
            message: `${crop.name} is sown in ${seasonList(lookup.seasons)}. ${pick.check.message}`, details: sowing.risks, requiresReason: true,
          });
          verification.push('Sowing date is outside every sowing window of the crop calendar.');
        }
      } else if (lookup.locked) selected = lookup.seasons[0];
      season = selected?.season ?? null;
      seasonVerified = Boolean(selected && !selected.provisional);
      if (selected?.provisional) verification.push('Season comes from a provisional calendar.');
    } else {
      if (input.season && !UNVERIFIED_SEASONS.includes(input.season)) throw new BadRequestException(`Choose one of: ${UNVERIFIED_SEASONS.join(', ')}.`);
      season = input.season ?? null;
      warnings.push({ code: 'SEASON_UNVERIFIED', level: 'warning', title: 'No crop calendar', message: lookup.note ?? 'This crop has no sowing calendar.', requiresReason: false });
      verification.push('No crop calendar for this crop.');
      if (input.sowingDate) {
        const check = checkSowingDate(input.sowingDate, []);
        if (check.status === 'invalid') throw new BadRequestException(check.message);
        sowing = { ...check, risks: [] };
      }
    }

    const row = selected?.rows.find((r) => sowing?.window?.start.endsWith(r.sowStart)) ?? selected?.rows[0] ?? null;
    const past = await this.pastCrops(farmerId, plot, profile?.pastCrops ?? null);
    const date = input.sowingDate && isIsoDate(input.sowingDate) ? input.sowingDate : todayIst();
    const rotation = checkRotation(crop, past, ROTATION, date);
    warnings.push(...rotation.warnings);
    if (rotation.status === 'caution') verification.push('Crop rotation warning.');
    const soil: SoilSummary = await this.land.soil(farmerId, plot);
    warnings.push(...soil.warnings);
    const nutrients = checkNutrientDrain(crop, soil, SOURCES.tnauCropSelect);
    warnings.push(...nutrients.warnings);
    if (nutrients.status === 'drain') verification.push('Crop draws down nutrients the soil is low in.');
    const water = checkWater(crop, plot.irrigation, row?.waterRegime ?? null);
    warnings.push(...water.warnings);
    if (water.status === 'caution') verification.push('Water availability warning.');
    let cost: BudgetResult | null = null;
    if (budget !== null && area !== null) {
      cost = checkBudget(budget, area, plot.areaUnit, place.state, costsFor(crop.id));
      warnings.push(...cost.warnings);
      if (cost.status === 'shortfall') verification.push('Budget is below the estimated cost.');
    }
    if (crop.durationMin === null) {
      warnings.push({ code: 'CROP_LIMITED_DATA', level: 'warning', title: 'Limited reference data', message: crop.notes ?? `There is little verified data for ${crop.name}.`, requiresReason: false });
      verification.push('Crop has limited reference data.');
    }
    return {
      datasetVersion: VERSION,
      crop: { id: crop.id, name: crop.name, family: crop.family },
      plot: { id: plot.id, name: plot.name, areaUnit: plot.areaUnit, irrigation: plot.irrigation },
      seasons: { options: lookup.seasons.map(publicSeason), unverifiedChoices: lookup.seasons.length ? [] : UNVERIFIED_SEASONS, note: lookup.note },
      season, seasonVerified, sowing,
      window: row ? { durationText: row.durationText, waterRegime: row.waterRegime } : null,
      rotation: { status: rotation.status, notes: rotation.notes, previous: rotation.previous },
      soil, nutrients,
      soilAlternatives: nutrients.status === 'drain' ? this.legumes(crop, place, input.sowingDate ?? null, sowing?.window?.end ?? null) : null,
      water, budget: cost, warnings,
      needsVerification: verification.length > 0, verificationReasons: verification,
    };
  }

  buildTimeline(evaluated: Awaited<ReturnType<AssessmentService['evaluate']>>, sowingDate: string) {
    return generateTimeline({
      crop: cropById(evaluated.crop.id),
      sowingDate,
      durationText: evaluated.window?.durationText ?? null,
      irrigation: evaluated.plot.irrigation,
      hasSoilTest: evaluated.soil.source === 'test',
      sameFamilyRotation: evaluated.rotation.status === 'caution',
      costComponents: evaluated.budget?.breakdown ?? [],
    });
  }

  async preview(farmerId: number, input: AssessInput) {
    const assessment = await this.evaluate(farmerId, input);
    return { assessment, timeline: input.sowingDate && assessment.season ? this.buildTimeline(assessment, input.sowingDate) : null };
  }

  /** The best five crops for the plot, scored only on checks that have data. */
  async recommend(farmerId: number, input: { plotId?: number; sowingDate?: string; area?: number; budget?: number }) {
    const { profile, place } = await this.land.farm(farmerId);
    const plot = await this.land.plot(farmerId, input.plotId);
    const date = input.sowingDate && isIsoDate(input.sowingDate) ? input.sowingDate : null;
    const [soil, past, land] = await Promise.all([this.land.soil(farmerId, plot), this.pastCrops(farmerId, plot, profile?.pastCrops ?? null), this.land.allocation(farmerId)]);
    const today = todayIst();
    const scored = CROPS.flatMap((crop) => {
      let season: SeasonOption | undefined;
      let seasonDetail = '';
      for (const s of seasonsFor(crop.id, place).seasons) {
        const check = checkSowingDate(date ?? today, windowsOf(s), today);
        const soon = !date && check.status === 'early' && check.daysOff <= 60;
        if (check.status === 'within' || soon) {
          season = s;
          seasonDetail = `${s.season}: ${soon ? `window opens in ${check.daysOff} days` : 'the date is in the sowing window'}`;
          break;
        }
      }
      if (!season) return [];
      const rotation = checkRotation(crop, past, ROTATION, date ?? today);
      const water = checkWater(crop, plot.irrigation, season.rows[0].waterRegime);
      const nutrients = checkNutrientDrain(crop, soil, SOURCES.tnauCropSelect);
      const cost = input.area && input.budget !== undefined ? checkBudget(input.budget, input.area, plot.areaUnit, place.state, costsFor(crop.id)) : null;
      const result = (ok: boolean, bad: boolean) => (ok ? 'pass' : bad ? 'fail' : 'unknown');
      const checks = [
        { label: 'Season', result: 'pass', detail: seasonDetail },
        { label: 'Crop rotation', result: result(rotation.status === 'ok', rotation.status === 'caution'), detail: rotation.status === 'caution' ? `Same family (${crop.family}) grown recently` : rotation.notes[0] ?? rotation.warnings[0]?.message ?? '' },
        { label: 'Water', result: result(water.status === 'ok', water.status === 'caution'), detail: water.warnings[0]?.message ?? water.summary },
        { label: 'Soil nutrients', result: result(nutrients.status === 'ok' && (nutrients.low.length > 0 || nutrients.isLegume), nutrients.status === 'drain'), detail: nutrients.summary },
        { label: 'Budget', result: result(cost?.status === 'ok', cost?.status === 'shortfall'), detail: !cost ? 'Enter area and budget to check' : cost.status === 'unavailable' ? 'No sourced cost data' : cost.warnings[0]?.message ?? 'Budget covers the estimate' },
        { label: 'Soil pH', result: 'unknown', detail: 'No sourced crop pH ranges' },
      ];
      return [{
        crop: { id: crop.id, name: crop.name, family: crop.family },
        season: season.season,
        window: publicSeason(season).windows[0].label,
        duration: crop.durationMin !== null ? `${crop.durationMin}–${crop.durationMax} days` : season.rows[0].durationText,
        checks,
        passed: checks.filter((c) => c.result === 'pass').length,
        failed: checks.filter((c) => c.result === 'fail').length,
        known: checks.filter((c) => c.result !== 'unknown').length,
      }];
    }).sort((a, b) => a.failed - b.failed || b.passed - a.passed || a.crop.name.localeCompare(b.crop.name));
    const top = scored.slice(0, 5);
    return {
      datasetVersion: VERSION,
      generatedFor: date ?? `${today} to ${addDays(today, 60)}`,
      soilSource: soil.source,
      freeLand: land.remaining === null ? null : `${land.remaining} ${land.unit}`,
      considered: scored.length,
      recommendations: top,
      note: !place.state ? 'Add your farm’s state and district to get recommendations.'
        : !top.length ? `No crop in the calendar can be sown ${date ? 'on that date' : 'in the next 60 days'}.` : null,
    };
  }
}
