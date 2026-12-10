import { PlanWarning, SoilRange, SoilResult, rateSoil } from "./checks";

/**
 * Soil nutrients and crop choice.
 *
 * Sources (read 2026-11-23):
 * - TNAU "Criteria to select crops in sequence for rotational cropping":
 *   "Non-leguminous crops should be followed by leguminous crops and vice-versa."
 * - TNAU dryland "Crop rotation": rotation "Prevents soil depletion"; legumes
 *   "replace some of the nitrogen corn and other grain crops remove."
 * A crop is treated as legume only when the crop list marks it nitrogen-fixing
 * (family Leguminosae). No crop-specific nutrient uptake figures are used.
 */

export interface SoilEstimateValues {
  ph: number | null;
  organicCarbon: number | null; // %
  totalNitrogen: number | null; // g/kg
  latitude: number;
  longitude: number;
  precision: string;
  fetchedAt: string; // ISO date
}

export interface SoilSummary extends SoilResult {
  /** Where the values come from: the plot's soil test, an estimate for the farm's location, or nothing. */
  source: "test" | "location" | null;
  estimate?: { totalNitrogen: number | null; precision: string; note: string; sourceTitle: string; sourceUrl: string } | null;
}

export const LOCATION_SOIL_NOTE =
  "Estimated for your farm's location from a global soil map (ISRIC SoilGrids, 250 m). A soil test of your own field is more accurate.";

/**
 * Rates a SoilGrids estimate with the same TNAU limits as a soil test.
 * Only pH and organic carbon are rated: SoilGrids gives total nitrogen, the
 * TNAU chart rates available nitrogen, so the two cannot be compared.
 */
export function rateSoilEstimate(
  estimate: SoilEstimateValues,
  ranges: SoilRange[],
  source: { title: string; url: string },
): SoilSummary {
  const rated = rateSoil(
    {
      testedOn: estimate.fetchedAt,
      ph: estimate.ph,
      organicCarbon: estimate.organicCarbon,
      nitrogen: null,
      phosphorus: null,
      potassium: null,
      units: {},
    },
    ranges,
  );
  const warnings: PlanWarning[] = rated.warnings.map((w) => ({
    ...w,
    message: `${w.message.replace(/ Fertilizer for this crop.*$/, "")} This is an estimate for your farm's location, not a soil test.`,
    source,
  }));
  warnings.push({
    code: "SOIL_FROM_LOCATION",
    level: "info",
    title: "Soil estimated from your farm's location",
    message: `${LOCATION_SOIL_NOTE} Add a soil test in Profile → Farm plots & soil tests for exact values.`,
    requiresReason: false,
    source,
  });
  return {
    ...rated,
    soilTestId: null,
    warnings,
    source: "location",
    estimate: {
      totalNitrogen: estimate.totalNitrogen,
      precision: estimate.precision,
      note: LOCATION_SOIL_NOTE,
      sourceTitle: source.title,
      sourceUrl: source.url,
    },
  };
}

export interface NutrientCheck {
  status: "drain" | "ok" | "unknown";
  /** Soil parameters rated Low that a non-legume would draw down further. */
  low: string[];
  isLegume: boolean;
  warnings: PlanWarning[];
  summary: string;
}

const NUTRIENT_PARAMETERS = ["nitrogen", "organicCarbon"];

export function checkNutrientDrain(
  crop: { name: string; nitrogenFixing: boolean | null },
  soil: SoilSummary,
  source: { title: string; url: string },
): NutrientCheck {
  const isLegume = crop.nitrogenFixing === true;
  if (soil.status === "unknown") {
    return { status: "unknown", low: [], isLegume, warnings: [], summary: "Soil nutrient status is unknown, so this cannot be checked." };
  }
  const low = soil.ratings.filter((r) => NUTRIENT_PARAMETERS.includes(r.parameter) && r.rating === "Low").map((r) => r.label.toLowerCase());
  if (isLegume) {
    return {
      status: "ok",
      low,
      isLegume,
      warnings: [],
      summary: `${crop.name} is a legume: it fixes nitrogen and puts some back into the soil.`,
    };
  }
  if (!low.length) {
    return { status: "ok", low, isLegume, warnings: [], summary: "Your soil is not rated low in nitrogen or organic carbon." };
  }
  const from = soil.source === "location" ? "estimated for your farm's location" : `from your soil test of ${soil.testedOn}`;
  return {
    status: "drain",
    low,
    isLegume,
    summary: `Soil is low in ${low.join(" and ")}; ${crop.name} is not a legume.`,
    warnings: [
      {
        code: "SOIL_NUTRIENT_DRAIN",
        level: "warning",
        title: `${crop.name} will use up nutrients your soil is low in`,
        message:
          `Your soil is low in ${low.join(" and ")} (${from}). ${crop.name} is not a legume: it takes nitrogen from the soil and ` +
          "puts none back. TNAU advises following non-legume crops with legumes, which replace some of the nitrogen other crops " +
          "remove. Choose one of the legumes suggested, or give a reason to continue.",
        requiresReason: true,
        source,
      },
    ],
  };
}
