// Shared agricultural reference data. Nothing here is estimated; gaps stay gaps.
import { NotFoundException } from '@nestjs/common';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { CostRow } from './logic/checks';
import { parseCsv } from './logic/csv';
import { DATASET_VERSION, REF_CALENDARS, REF_CROPS, REF_ROTATION, REF_SOIL_RANGES, SOURCES, VERIFIED } from './logic/reference-data';
import { CalendarRow } from './logic/season';

export const CROPS = [...REF_CROPS].sort((a, b) => a.name.localeCompare(b.name)).map(({ familySource, ...crop }) => ({
  ...crop,
  sources: [...(familySource ? [{ field: 'family', ...SOURCES[familySource] }] : []), ...(crop.faoName ? [{ field: 'duration, water need, growth stages', ...SOURCES.fao }] : [])],
}));
export const CALENDARS: CalendarRow[] = REF_CALENDARS.map(({ source, ...row }) => ({ ...row, sourceTitle: SOURCES[source].title, sourceUrl: SOURCES[source].url, verifiedOn: VERIFIED }));
export const ROTATION = REF_ROTATION.map(({ source, ...rule }) => ({ ...rule, sourceTitle: SOURCES[source].title, sourceUrl: SOURCES[source].url }));
export const SOIL_RANGES = REF_SOIL_RANGES.map(({ source, ...range }) => ({ ...range, sourceTitle: SOURCES[source].title, sourceUrl: SOURCES[source].url }));
export const VERSION = DATASET_VERSION;

export function cropById(id: string) {
  const crop = CROPS.find((c) => c.id === id);
  if (!crop) throw new NotFoundException('That crop is not in the crop catalogue.');
  return crop;
}
export type RefCrop = ReturnType<typeof cropById>;

// Per-hectare cultivation costs come only from a sourced file; without one, budgets show "unavailable".
const COST_FILE = process.env.CROP_COSTS_FILE || join(__dirname, '..', '..', 'reference-data', 'crop-costs.csv');
export function costsFor(cropId: string): CostRow[] {
  if (!existsSync(COST_FILE)) return [];
  return parseCsv(readFileSync(COST_FILE, 'utf8'))
    .filter((r) => r.crop_id === cropId && Number(r.per_hectare) > 0 && r.source_title && r.source_url)
    .map((r) => ({ cropId, state: r.state || null, costYear: r.cost_year, perHectare: Number(r.per_hectare), components: null, sourceTitle: r.source_title, sourceUrl: r.source_url }));
}
