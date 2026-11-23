import { createHash } from "crypto";
import { existsSync, readFileSync } from "fs";
import { join } from "path";

/**
 * Imported reference rows (from your CSV files) live in
 * backend/data/crop-reference/imported.json, next to the built-in dataset.
 * Every imported row must name its source; rows without one are rejected.
 */

export const IMPORT_FILE = () =>
  process.env.CROP_REFERENCE_FILE || join(process.cwd(), "data", "crop-reference", "imported.json");

export interface ImportedCrop {
  id: string;
  name: string;
  aliases: string[];
  family: string | null;
  durationMin: number | null;
  durationMax: number | null;
  waterNeedMin: number | null;
  waterNeedMax: number | null;
  droughtSensitivity: string | null;
  notes: string | null;
  sourceTitle: string;
  sourceUrl: string;
}

export interface ImportedCalendar {
  cropId: string;
  level: "district" | "zone" | "state" | "national";
  state: string | null;
  districts: string[];
  excludeDistricts: string[];
  season: string;
  sowStart: string;
  sowEnd: string;
  durationText: string | null;
  waterRegime: "irrigated" | "rainfed" | null;
  variety: string | null;
  provisional: boolean;
  note: string | null;
  sourceTitle: string;
  sourceUrl: string;
  verifiedOn: string;
}

export interface ImportedCost {
  cropId: string;
  state: string | null;
  costYear: string;
  perHectare: number;
  components: Record<string, number> | null;
  sourceTitle: string;
  sourceUrl: string;
}

export interface ImportedData {
  crops: ImportedCrop[];
  calendars: ImportedCalendar[];
  costs: ImportedCost[];
}

export const EMPTY_IMPORT: ImportedData = { crops: [], calendars: [], costs: [] };

export function readImported(file = IMPORT_FILE()): ImportedData {
  if (!existsSync(file)) return EMPTY_IMPORT;
  const data = JSON.parse(readFileSync(file, "utf8"));
  return { crops: data.crops ?? [], calendars: data.calendars ?? [], costs: data.costs ?? [] };
}

/** Short hash of the imported rows: part of the dataset version, so a new import reloads the tables. */
export function importHash(data: ImportedData): string | null {
  if (!data.crops.length && !data.calendars.length && !data.costs.length) return null;
  return createHash("sha256").update(JSON.stringify(data)).digest("hex").slice(0, 8);
}

/** RFC 4180 CSV: quoted fields, doubled quotes, commas and newlines inside quotes. */
export function parseCsv(textIn: string): Record<string, string>[] {
  const text = textIn.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const nonEmpty = rows.filter((r) => r.some((c) => c.trim()));
  if (!nonEmpty.length) return [];
  const header = nonEmpty[0].map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  return nonEmpty.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? "").trim()])));
}

const list = (v: string | undefined) => (v || "").split(/[;|]/).map((s) => s.trim()).filter(Boolean);
const num = (v: string | undefined) => (v === undefined || v === "" ? null : Number(v));
const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const MD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "06-15", "6/15", "Jun 15", "June" (start: 1st, end: last day). */
export function monthDay(value: string, end: boolean): string | null {
  const v = value.trim().toLowerCase();
  if (MD.test(v)) return v;
  let m = v.match(/^(\d{1,2})[/-](\d{1,2})$/);
  if (m) {
    const md = `${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
    return MD.test(md) ? md : null;
  }
  m = v.match(/^([a-z]{3})[a-z]*\.?\s*(\d{1,2})?$/);
  if (m) {
    const month = MONTHS.indexOf(m[1]) + 1;
    if (!month) return null;
    const last = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
    const day = m[2] ? Number(m[2]) : end ? last : 1;
    if (day < 1 || day > last) return null;
    return `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  return null;
}

export interface ConvertResult<T> {
  rows: T[];
  errors: string[];
}

function needSource(r: Record<string, string>, line: number, errors: string[]): boolean {
  if (!r.source_title || !/^https?:\/\//.test(r.source_url || "")) {
    errors.push(`Row ${line}: source_title and an http(s) source_url are required.`);
    return false;
  }
  return true;
}

export function convertCrops(records: Record<string, string>[]): ConvertResult<ImportedCrop> {
  const rows: ImportedCrop[] = [];
  const errors: string[] = [];
  records.forEach((r, i) => {
    const line = i + 2;
    const name = r.name || r.crop || r.crop_name;
    if (!name) return errors.push(`Row ${line}: name is required.`);
    if (!needSource(r, line, errors)) return;
    const values = [num(r.duration_min), num(r.duration_max), num(r.water_need_min), num(r.water_need_max)];
    if (values.some((v) => v !== null && !(v >= 0))) return errors.push(`Row ${line}: durations and water needs must be numbers.`);
    rows.push({
      id: slug(r.id || name),
      name,
      aliases: list(r.aliases),
      family: r.family || null,
      durationMin: values[0],
      durationMax: values[1],
      waterNeedMin: values[2],
      waterNeedMax: values[3],
      droughtSensitivity: r.drought_sensitivity || null,
      notes: r.notes || null,
      sourceTitle: r.source_title,
      sourceUrl: r.source_url,
    });
  });
  return { rows, errors };
}

export function convertCalendars(records: Record<string, string>[], cropIds: Set<string>): ConvertResult<ImportedCalendar> {
  const rows: ImportedCalendar[] = [];
  const errors: string[] = [];
  records.forEach((r, i) => {
    const line = i + 2;
    const cropId = slug(r.crop_id || r.crop || "");
    if (!cropIds.has(cropId)) return errors.push(`Row ${line}: unknown crop "${r.crop_id || r.crop}". Import it as a crop first.`);
    if (!r.season) return errors.push(`Row ${line}: season is required.`);
    const start = monthDay(r.sow_start || "", false);
    const end = monthDay(r.sow_end || "", true);
    if (!start || !end) return errors.push(`Row ${line}: sow_start and sow_end must be like 06-15 or Jun 15.`);
    if (!needSource(r, line, errors)) return;
    const districts = list(r.districts);
    const level = (r.level || (districts.length ? "district" : r.state ? "state" : "national")).toLowerCase();
    if (!["district", "zone", "state", "national"].includes(level)) return errors.push(`Row ${line}: level must be district, zone, state or national.`);
    if (level !== "national" && !r.state) return errors.push(`Row ${line}: state is required unless level is national.`);
    const water = (r.water_regime || "").toLowerCase();
    rows.push({
      cropId,
      level: level as ImportedCalendar["level"],
      state: level === "national" ? null : r.state,
      districts,
      excludeDistricts: list(r.exclude_districts),
      season: r.season,
      sowStart: start,
      sowEnd: end,
      durationText: r.duration_text || null,
      waterRegime: water === "irrigated" || water === "rainfed" ? water : null,
      variety: r.variety || null,
      // National rows are always provisional: they are never a regional calendar.
      provisional: level === "national" || /^(true|yes|1)$/i.test(r.provisional || ""),
      note: r.note || null,
      sourceTitle: r.source_title,
      sourceUrl: r.source_url,
      verifiedOn: /^\d{4}-\d{2}-\d{2}$/.test(r.verified_on || "") ? r.verified_on : new Date().toISOString().slice(0, 10),
    });
  });
  return { rows, errors };
}

const COST_COMPONENTS = ["seed", "land_preparation", "fertilizer", "irrigation", "labour", "crop_protection", "harvesting", "other"];
const camel = (s: string) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());

export function convertCosts(records: Record<string, string>[], cropIds: Set<string>): ConvertResult<ImportedCost> {
  const rows: ImportedCost[] = [];
  const errors: string[] = [];
  records.forEach((r, i) => {
    const line = i + 2;
    const cropId = slug(r.crop_id || r.crop || "");
    if (!cropIds.has(cropId)) return errors.push(`Row ${line}: unknown crop "${r.crop_id || r.crop}".`);
    const perHectare = num(r.per_hectare);
    if (perHectare === null || !(perHectare > 0)) return errors.push(`Row ${line}: per_hectare must be a positive number.`);
    if (!r.cost_year) return errors.push(`Row ${line}: cost_year is required (the year the cost refers to).`);
    if (!needSource(r, line, errors)) return;
    const components: Record<string, number> = {};
    for (const c of COST_COMPONENTS) {
      const v = num(r[c]);
      if (v !== null && v >= 0) components[camel(c)] = v;
    }
    rows.push({
      cropId,
      state: r.state || null,
      costYear: r.cost_year,
      perHectare,
      components: Object.keys(components).length ? components : null,
      sourceTitle: r.source_title,
      sourceUrl: r.source_url,
    });
  });
  return { rows, errors };
}
