/**
 * Adds sourced crop reference rows from a CSV file.
 *
 *   npm run crop-ref:import -- --type crops     --file data/crops.csv
 *   npm run crop-ref:import -- --type calendars --file data/calendars.csv
 *   npm run crop-ref:import -- --type costs     --file data/costs.csv
 *   add --dry-run to only check the file
 *
 * Columns (header names, any order):
 *   crops:     name, id?, aliases (a;b), family, duration_min, duration_max, water_need_min,
 *              water_need_max, drought_sensitivity, notes, source_title, source_url
 *   calendars: crop_id (or crop), level (district|zone|state|national), state, districts (a;b),
 *              exclude_districts, season, sow_start, sow_end (06-15 or Jun 15), duration_text,
 *              water_regime (irrigated|rainfed), variety, provisional, note, source_title,
 *              source_url, verified_on (YYYY-MM-DD)
 *   costs:     crop_id, state, cost_year, per_hectare, seed, land_preparation, fertilizer,
 *              irrigation, labour, crop_protection, harvesting, other, source_title, source_url
 *
 * Rows go to data/crop-reference/imported.json. The backend loads them into the
 * reference tables on its next start (the dataset version includes a hash of the file).
 */
import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname } from "path";
import { REF_CROPS } from "../crop-planning/reference/reference-data";
import {
  IMPORT_FILE,
  ImportedData,
  convertCalendars,
  convertCosts,
  convertCrops,
  parseCsv,
  readImported,
} from "../crop-planning/reference/csv-import";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function main() {
  const type = arg("--type");
  const file = arg("--file");
  const dryRun = process.argv.includes("--dry-run");
  if (!type || !file || !["crops", "calendars", "costs"].includes(type)) {
    console.error("Usage: npm run crop-ref:import -- --type crops|calendars|costs --file <csv> [--dry-run]");
    process.exit(1);
  }
  const records = parseCsv(readFileSync(file, "utf8"));
  const current: ImportedData = readImported();
  const cropIds = new Set([...REF_CROPS.map((c) => c.id), ...current.crops.map((c) => c.id)]);

  let added = 0;
  let errors: string[] = [];
  const next: ImportedData = { ...current };
  if (type === "crops") {
    const result = convertCrops(records);
    errors = result.errors;
    const clash = result.rows.filter((r) => REF_CROPS.some((c) => c.id === r.id));
    clash.forEach((r) => errors.push(`Crop "${r.name}" (${r.id}) is already in the built-in dataset; edit reference-data.ts instead.`));
    const fresh = result.rows.filter((r) => !clash.includes(r));
    next.crops = [...current.crops.filter((c) => !fresh.some((r) => r.id === c.id)), ...fresh];
    added = fresh.length;
  } else if (type === "calendars") {
    const result = convertCalendars(records, cropIds);
    errors = result.errors;
    next.calendars = [...current.calendars, ...result.rows];
    added = result.rows.length;
  } else {
    const result = convertCosts(records, cropIds);
    errors = result.errors;
    next.costs = [
      ...current.costs.filter((c) => !result.rows.some((r) => r.cropId === c.cropId && r.state === c.state && r.costYear === c.costYear)),
      ...result.rows,
    ];
    added = result.rows.length;
  }

  console.log(`${records.length} rows read, ${added} accepted, ${errors.length} rejected.`);
  errors.forEach((e) => console.log(`  - ${e}`));
  if (dryRun) {
    console.log("Dry run: nothing written.");
    return;
  }
  if (!added) return;
  const target = IMPORT_FILE();
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, JSON.stringify(next, null, 2) + "\n");
  console.log(`Written to ${target}. Restart the backend to load it.`);
}

main();
