import { daysBetween } from "./dates";

/** A message shown to the farmer and the supervisor. `requiresReason` ones need a reason to continue. */
export interface PlanWarning {
  code: string;
  level: "info" | "warning";
  title: string;
  message: string;
  requiresReason: boolean;
  details?: string[];
  source?: { title: string; url: string } | null;
}

// ---------- Crop rotation ----------

export interface RotationRule {
  kind: "same_family" | "after_legume";
  family: string | null;
  effect: "caution" | "good";
  minGapYears: number | null;
  reason: string;
  provisional: boolean;
  sourceTitle: string;
  sourceUrl: string;
}

export interface PastCrop {
  cropName: string;
  family: string | null;
  sowingDate: string | null;
  harvestDate: string | null;
  source: "plan" | "legacy" | "profile";
}

export interface RotationResult {
  status: "ok" | "caution" | "unknown";
  previous: PastCrop | null;
  sameFamilyRecent: PastCrop[];
  warnings: PlanWarning[];
  notes: string[];
}

/** Past crops ordered newest first by harvest (or sowing) date. */
export function sortHistory(history: PastCrop[]): PastCrop[] {
  const key = (c: PastCrop) => c.harvestDate || c.sowingDate || "";
  return [...history].sort((a, b) => key(b).localeCompare(key(a)));
}

export function checkRotation(
  crop: { name: string; family: string | null; nitrogenFixing: boolean | null },
  history: PastCrop[],
  rules: RotationRule[],
  sowingDate: string,
): RotationResult {
  const sorted = sortHistory(history);
  const previous = sorted[0] ?? null;
  const notes: string[] = [];
  if (crop.nitrogenFixing) notes.push(`${crop.name} is a legume (Leguminosae).`);
  if (!previous) {
    return {
      status: "unknown",
      previous: null,
      sameFamilyRecent: [],
      warnings: [
        {
          code: "ROTATION_NO_HISTORY",
          level: "info",
          title: "No previous crop recorded",
          message: "No earlier crop is recorded for this plot, so crop rotation cannot be checked.",
          requiresReason: false,
        },
      ],
      notes,
    };
  }
  if (!crop.family) {
    return {
      status: "unknown",
      previous,
      sameFamilyRecent: [],
      warnings: [
        {
          code: "ROTATION_NO_FAMILY",
          level: "info",
          title: "Crop family unknown",
          message: `The plant family of ${crop.name} is not in the reference data, so rotation cannot be checked.`,
          requiresReason: false,
        },
      ],
      notes,
    };
  }

  const general = rules.find((r) => r.kind === "same_family" && !r.family);
  const specific = rules.find((r) => r.kind === "same_family" && r.family === crop.family);
  const gapYears = (specific ?? general)?.minGapYears ?? null;
  const recent = sorted.filter((past) => {
    if (past.family !== crop.family) return false;
    if (!gapYears) return past === previous;
    const when = past.harvestDate || past.sowingDate;
    return !when || daysBetween(when, sowingDate) < gapYears * 365;
  });

  const warnings: PlanWarning[] = [];
  if (recent.length && (general || specific)) {
    const rule = specific ?? general!;
    warnings.push({
      code: "ROTATION_SAME_FAMILY",
      level: "warning",
      title: `Same crop family (${crop.family}) grown recently`,
      message:
        `${recent.map((p) => p.cropName).join(", ")} ${recent.length === 1 ? "was" : "were"} grown on this plot` +
        `${gapYears ? ` within the last ${gapYears} years` : ""}. ${rule.reason}`,
      requiresReason: true,
      details: [specific && general ? general.reason : null].filter(Boolean) as string[],
      source: { title: rule.sourceTitle, url: rule.sourceUrl },
    });
  }
  if (!previous.family) notes.push(`The family of the previous crop (${previous.cropName}) is unknown.`);
  else if (!recent.length) notes.push(`Different family from the previous crop (${previous.cropName}, ${previous.family}).`);

  const legumeRule = rules.find((r) => r.kind === "after_legume");
  if (legumeRule && previous.family === "Leguminosae" && crop.family !== "Leguminosae") {
    notes.push(`${legumeRule.reason}${legumeRule.provisional ? " (provisional)" : ""}`);
  }
  return { status: warnings.length ? "caution" : "ok", previous, sameFamilyRecent: recent, warnings, notes };
}

// ---------- Soil ----------

export interface SoilRange {
  parameter: string;
  unit: string;
  lowBelow: number | null;
  highAbove: number | null;
  classes: Array<{ label: string; min: number | null; max: number | null }>;
  note: string | null;
  sourceTitle: string;
  sourceUrl: string;
}

export interface SoilTestValues {
  id?: number;
  testedOn: string;
  ph: number | null;
  organicCarbon: number | null;
  nitrogen: number | null;
  phosphorus: number | null;
  potassium: number | null;
  units: Record<string, string>;
}

export interface SoilRating {
  parameter: string;
  label: string;
  value: number;
  unit: string;
  rating: string | null;
  note: string | null;
}

export interface SoilResult {
  status: "unknown" | "rated";
  testedOn: string | null;
  soilTestId: number | null;
  ratings: SoilRating[];
  warnings: PlanWarning[];
}

const SOIL_LABEL: Record<string, string> = {
  ph: "Soil pH",
  organicCarbon: "Organic carbon",
  nitrogen: "Available nitrogen (N)",
  phosphorus: "Available phosphorus (P)",
  potassium: "Available potassium (K)",
};
const DEFAULT_UNITS: Record<string, string> = { ph: "pH", organicCarbon: "%", nitrogen: "kg/ha", phosphorus: "kg/ha", potassium: "kg/ha" };
const sameUnit = (a: string, b: string) => a.replace(/\s+/g, "").toLowerCase() === b.replace(/\s+/g, "").toLowerCase();

export function rateSoil(test: SoilTestValues | null, ranges: SoilRange[]): SoilResult {
  if (!test) {
    return {
      status: "unknown",
      testedOn: null,
      soilTestId: null,
      ratings: [],
      warnings: [
        {
          code: "SOIL_UNKNOWN",
          level: "info",
          title: "Soil Nutrient Status Unknown",
          message: "No soil test is recorded for this plot. Add one in Profile → Farm plots & soil tests to get nutrient checks.",
          requiresReason: false,
        },
      ],
    };
  }
  const ratings: SoilRating[] = [];
  const warnings: PlanWarning[] = [];
  for (const parameter of Object.keys(SOIL_LABEL)) {
    const value = (test as any)[parameter];
    if (value === null || value === undefined) continue;
    const unit = test.units?.[parameter] || DEFAULT_UNITS[parameter];
    const range = ranges.find((r) => r.parameter === parameter);
    let rating: string | null = null;
    let note: string | null = null;
    if (!range) note = "No reference range loaded.";
    else if (!sameUnit(unit, range.unit)) note = `Reported in ${unit}; the reference range is in ${range.unit}, so it is not rated.`;
    else if (range.classes.length) {
      rating = range.classes.find((c) => (c.min === null || value >= c.min) && (c.max === null || value < c.max))?.label ?? null;
    } else if (range.lowBelow !== null && value < range.lowBelow) rating = "Low";
    else if (range.highAbove !== null && value > range.highAbove) rating = "High";
    else rating = "Medium";
    ratings.push({ parameter, label: SOIL_LABEL[parameter], value, unit, rating, note });
    if (rating === "Low" && range) {
      warnings.push({
        code: `SOIL_LOW_${parameter.toUpperCase()}`,
        level: "warning",
        title: `${SOIL_LABEL[parameter]} is low`,
        message:
          `${value} ${unit} is below ${range.lowBelow} ${range.unit}. Fertilizer for this crop should follow a ` +
          "soil-test based dose; your supervisor will confirm it.",
        requiresReason: false,
        source: { title: range.sourceTitle, url: range.sourceUrl },
      });
    }
  }
  return { status: "rated", testedOn: test.testedOn, soilTestId: test.id ?? null, ratings, warnings };
}

// ---------- Water ----------

export const isRainfed = (irrigation: string | null | undefined) => /rain|none|no irrigation/i.test(irrigation || "");

export function checkWater(
  crop: { name: string; waterNeedMin: number | null; waterNeedMax: number | null; droughtSensitivity: string | null },
  irrigation: string | null,
  calendarRegime: "irrigated" | "rainfed" | null,
): { status: "ok" | "caution" | "unknown"; warnings: PlanWarning[]; summary: string } {
  const need =
    crop.waterNeedMin !== null ? `${crop.waterNeedMin}–${crop.waterNeedMax} mm per season (FAO)` : "no FAO water need figure";
  if (!irrigation) {
    return { status: "unknown", warnings: [], summary: `Water: ${need}. Irrigation source not recorded for this plot.` };
  }
  const warnings: PlanWarning[] = [];
  if (isRainfed(irrigation) && calendarRegime === "irrigated") {
    warnings.push({
      code: "WATER_IRRIGATED_SEASON",
      level: "warning",
      title: "This season is for irrigated crops",
      message: `The regional calendar lists this season as irrigated, but the plot is ${irrigation}.`,
      requiresReason: true,
    });
  }
  if (isRainfed(irrigation) && crop.droughtSensitivity === "high") {
    warnings.push({
      code: "WATER_HIGH_SENSITIVITY",
      level: "warning",
      title: "Crop is highly sensitive to drought",
      message: `FAO rates ${crop.name} as highly sensitive to water shortage (${need}); the plot is ${irrigation}.`,
      requiresReason: true,
    });
  }
  if (crop.droughtSensitivity === null && crop.waterNeedMin === null) {
    return { status: warnings.length ? "caution" : "unknown", warnings, summary: `Water: ${need}. Irrigation: ${irrigation}.` };
  }
  return { status: warnings.length ? "caution" : "ok", warnings, summary: `Water: ${need}. Irrigation: ${irrigation}.` };
}

// ---------- Budget ----------

export interface CostRow {
  cropId: string;
  state: string | null;
  costYear: string;
  perHectare: number;
  components: Record<string, number> | null;
  sourceTitle: string;
  sourceUrl: string;
}

/** Hectares per unit. Bigha differs between states, so it is not converted. */
const HECTARES_PER: Record<string, number> = { acres: 0.404686, acre: 0.404686, hectares: 1, hectare: 1, gunta: 0.0101171, cents: 0.00404686 };

export function toHectares(area: number, unit: string): number | null {
  const factor = HECTARES_PER[String(unit || "acres").toLowerCase()];
  return factor ? area * factor : null;
}

export interface BudgetResult {
  status: "ok" | "shortfall" | "unavailable";
  budget: number;
  estimate: number | null;
  breakdown: Array<{ component: string; amount: number }>;
  difference: number | null;
  basis: string;
  warnings: PlanWarning[];
}

export function checkBudget(
  budget: number,
  area: number,
  unit: string,
  state: string | null | undefined,
  costs: CostRow[],
): BudgetResult {
  const hectares = toHectares(area, unit);
  const row =
    costs.find((c) => c.state && state && c.state.toLowerCase() === String(state).toLowerCase()) ??
    costs.find((c) => !c.state);
  if (!row || hectares === null) {
    const why = !row
      ? "No sourced cultivation-cost data for this crop in your state yet."
      : `Area in ${unit} cannot be converted to hectares reliably.`;
    return {
      status: "unavailable",
      budget,
      estimate: null,
      breakdown: [],
      difference: null,
      basis: why,
      warnings: [
        {
          code: "BUDGET_NO_ESTIMATE",
          level: "info",
          title: "Cost estimate unavailable",
          message: `${why} Your supervisor will review whether the budget is enough.`,
          requiresReason: false,
        },
      ],
    };
  }
  const estimate = Math.round(row.perHectare * hectares);
  const breakdown = Object.entries(row.components ?? {}).map(([component, perHa]) => ({
    component,
    amount: Math.round(perHa * hectares),
  }));
  const difference = Math.round(budget - estimate);
  const basis = `${row.sourceTitle}, ${row.costYear}${row.state ? `, ${row.state}` : ", all-India"} (not adjusted for later price changes)`;
  const warnings: PlanWarning[] =
    difference < 0
      ? [
          {
            code: "BUDGET_SHORTFALL",
            level: "warning",
            title: "Budget may not cover the estimated cost",
            message: `Estimated cost is about ₹${estimate.toLocaleString("en-IN")}; your budget is ₹${budget.toLocaleString("en-IN")} (short by about ₹${(-difference).toLocaleString("en-IN")}).`,
            requiresReason: true,
            source: { title: row.sourceTitle, url: row.sourceUrl },
          },
        ]
      : [];
  return { status: difference < 0 ? "shortfall" : "ok", budget, estimate, breakdown, difference, basis, warnings };
}
