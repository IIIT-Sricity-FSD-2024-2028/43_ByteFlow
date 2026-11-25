import { addDays, daysBetween, isIsoDate } from "./dates";
import { isRainfed } from "./checks";

export interface StageRow {
  total: number;
  initial: number;
  development: number;
  mid: number;
  late: number;
}

export interface TimelineActivity {
  id: string;
  type: string;
  title: string;
  description: string;
  start: string | null;
  end: string | null;
  resources: string[];
  estimatedCost: number | null;
  actions: string[];
  basis: string;
}

export interface TimelineInput {
  crop: { name: string; stages: StageRow[]; durationMin: number | null; durationMax: number | null; faoName: string | null };
  sowingDate: string;
  durationText: string | null; // from the regional calendar row, e.g. "130 - 135 days"
  irrigation: string | null;
  hasSoilTest: boolean;
  sameFamilyRotation: boolean;
  costComponents: Array<{ component: string; amount: number }>;
}

const GENERAL = "General scheduling guidance (not from a crop-specific source); your supervisor reviews it.";

/** Numbers in "< 120 days", "130 - 135 days", "> 145 days": their mean, or null. */
export function durationFromText(text: string | null): number | null {
  const nums = (text || "").match(/\d+/g)?.map(Number) ?? [];
  return nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : null;
}

/** The FAO row closest to the regional duration, else the shorter row. */
export function pickStageRow(stages: StageRow[], wanted: number | null): StageRow | null {
  if (!stages.length) return null;
  if (!wanted) return stages[0];
  return [...stages].sort((a, b) => Math.abs(a.total - wanted) - Math.abs(b.total - wanted))[0];
}

/** Splits a published cost component across the activities it pays for. */
function costFor(components: TimelineInput["costComponents"], component: string, share = 1): number | null {
  const found = components.find((c) => c.component === component);
  return found ? Math.round(found.amount * share) : null;
}

export function generateTimeline(input: TimelineInput): { activities: TimelineActivity[]; harvestStart: string | null; harvestEnd: string | null; basis: string } {
  if (!isIsoDate(input.sowingDate)) throw new Error("A valid sowing date is required to build the timeline.");
  const sow = input.sowingDate;
  const { crop } = input;
  const regional = durationFromText(input.durationText);
  const stage = pickStageRow(crop.stages, regional);
  const rainfed = isRainfed(input.irrigation);
  const c = input.costComponents;
  const out: TimelineActivity[] = [];
  const add = (a: Omit<TimelineActivity, "basis"> & { basis?: string }) => out.push({ basis: GENERAL, ...a });

  if (!input.hasSoilTest) {
    add({
      id: "soil-test",
      type: "soil",
      title: "Soil test",
      description: "No soil test is on record for this plot. Test before applying fertilizer so doses can follow the result.",
      start: addDays(sow, -30),
      end: addDays(sow, -15),
      resources: ["Soil sample", "Soil testing laboratory"],
      estimatedCost: null,
      actions: ["Collect a composite soil sample from the plot", "Record the result in Profile → Farm plots & soil tests"],
    });
  }
  add({
    id: "land-prep",
    type: "land-preparation",
    title: "Land preparation",
    description: "Plough, level and prepare the field for sowing or transplanting.",
    start: addDays(sow, -21),
    end: addDays(sow, -1),
    resources: ["Tillage equipment", "Labour"],
    estimatedCost: costFor(c, "landPreparation"),
    actions: ["Clear crop residue", "Plough and level the field"],
  });
  add({
    id: "seed-procurement",
    type: "procurement",
    title: "Seed procurement",
    description: `Buy seed or seedlings of a ${crop.name} variety suited to the season.`,
    start: addDays(sow, -21),
    end: addDays(sow, -7),
    resources: ["Seed / seedlings"],
    estimatedCost: costFor(c, "seed"),
    actions: ["Choose a variety recommended for your area", "Buy from a certified source"],
  });
  add({
    id: "sowing",
    type: "sowing",
    title: "Sowing / transplanting",
    description: `Sow or transplant ${crop.name} on the planned date.`,
    start: sow,
    end: addDays(sow, 2),
    resources: ["Seed / seedlings", "Labour"],
    estimatedCost: null,
    actions: ["Sow at the recommended spacing", "Record the actual sowing date"],
  });
  add({
    id: "fertilizer-basal",
    type: "fertilizer",
    title: "Basal fertilizer",
    description: input.hasSoilTest
      ? "Apply the basal dose worked out from the soil test."
      : "Apply the basal dose. Without a soil test the dose must come from your supervisor.",
    start: addDays(sow, -1),
    end: sow,
    resources: ["Fertilizer / manure"],
    estimatedCost: costFor(c, "fertilizer", 0.5),
    actions: ["Use a soil-test based dose"],
  });

  let harvestStart: string | null = null;
  let harvestEnd: string | null = null;
  let basis: string;

  if (stage) {
    const fao = `FAO Table 7 growth stages (${crop.faoName ?? crop.name}, ${stage.total}-day row)`;
    basis = `${fao}${regional ? `, chosen to match the regional duration of about ${regional} days` : ""}.`;
    const devStart = stage.initial;
    const midStart = devStart + stage.development;
    const lateStart = midStart + stage.mid;
    const stages = [
      ["initial", "Initial stage", 0, stage.initial],
      ["development", "Crop development stage", devStart, stage.development],
      ["mid", "Mid-season stage", midStart, stage.mid],
      ["late", "Late season stage", lateStart, stage.late],
    ] as const;
    for (const [key, label, offset, days] of stages) {
      add({
        id: `irrigation-${key}`,
        type: "irrigation",
        title: rainfed ? `Soil moisture check — ${label.toLowerCase()}` : `Irrigation — ${label.toLowerCase()}`,
        description: rainfed
          ? "Rainfed plot: watch soil moisture and give protective irrigation if water is available."
          : `Irrigate as needed during the ${label.toLowerCase()} (${days} days).`,
        start: addDays(sow, offset),
        end: addDays(sow, offset + days - 1),
        resources: rainfed ? [] : ["Irrigation water", "Pump / channel"],
        estimatedCost: rainfed ? null : costFor(c, "irrigation", 0.25),
        actions: rainfed ? ["Check soil moisture weekly"] : ["Irrigate based on soil moisture, not a fixed calendar"],
        basis: `${fao}: ${label.toLowerCase()} is days ${offset + 1}–${offset + days}.`,
      });
    }
    add({
      id: "fertilizer-top",
      type: "fertilizer",
      title: "Top dressing",
      description: "Apply the split dose during crop development.",
      start: addDays(sow, devStart),
      end: addDays(sow, devStart + 7),
      resources: ["Fertilizer"],
      estimatedCost: costFor(c, "fertilizer", 0.5),
      actions: ["Use a soil-test based dose"],
      basis: `${fao}: timed to the start of crop development (day ${devStart + 1}).`,
    });
    add({
      id: "weed-management",
      type: "weeding",
      title: "Weed management",
      description: "Keep weeds down while the crop canopy develops.",
      start: addDays(sow, Math.max(10, Math.round(stage.initial / 2))),
      end: addDays(sow, midStart - 1),
      resources: ["Labour", "Weeder"],
      estimatedCost: costFor(c, "labour", 0.3),
      actions: ["Weed by hand or machine before weeds set seed"],
    });
    add({
      id: "pest-monitoring",
      type: "pest-control",
      title: "Pest and disease monitoring",
      description: input.sameFamilyRotation
        ? "A crop of the same family was grown recently: scout more often for carried-over soil pests and diseases."
        : "Scout the crop regularly and act only when a pest or disease is found.",
      start: addDays(sow, stage.initial),
      end: addDays(sow, lateStart + stage.late - 1),
      resources: ["Scouting", "Crop protection inputs if needed"],
      estimatedCost: costFor(c, "cropProtection"),
      actions: [input.sameFamilyRotation ? "Scout twice a week" : "Scout once a week", "Report problems to your supervisor"],
    });
    add({
      id: "growth-monitoring",
      type: "monitoring",
      title: "Crop growth monitoring",
      description: "Check crop growth and flowering during the mid-season stage.",
      start: addDays(sow, midStart),
      end: addDays(sow, lateStart - 1),
      resources: [],
      estimatedCost: null,
      actions: ["Note crop stage and health every week"],
      basis: `${fao}: mid-season stage.`,
    });
    harvestStart = addDays(sow, Math.max(lateStart, stage.total - 10));
    harvestEnd = addDays(sow, stage.total);
  } else {
    const total = regional ?? crop.durationMax ?? null;
    const shortest = regional ?? crop.durationMin ?? null;
    basis = total
      ? `No FAO stage split for ${crop.name}; harvest window from ${regional ? "the regional calendar duration" : "the FAO growing period"}.`
      : `No verified duration for ${crop.name}; the supervisor sets the harvest date.`;
    add({
      id: "crop-care",
      type: "crop-care",
      title: "Crop care (irrigation, nutrients, weeds, pests)",
      description:
        "The source data has no growth-stage split for this crop, so these tasks are not scheduled. Your supervisor will add them.",
      start: addDays(sow, 3),
      end: shortest ? addDays(sow, shortest - 1) : null,
      resources: [],
      estimatedCost: null,
      actions: ["Supervisor to schedule irrigation, fertilizer, weeding and pest checks"],
    });
    if (total && shortest) {
      harvestStart = addDays(sow, shortest);
      harvestEnd = addDays(sow, total);
    }
  }

  add({
    id: "harvest",
    type: "harvesting",
    title: "Harvesting",
    description: harvestStart ? `Harvest ${crop.name} at maturity.` : "Harvest date to be set by your supervisor.",
    start: harvestStart,
    end: harvestEnd,
    resources: ["Labour", "Harvest equipment"],
    estimatedCost: costFor(c, "harvesting"),
    actions: ["Harvest at physiological maturity", "Record the actual harvest date and yield"],
    basis,
  });
  add({
    id: "post-harvest",
    type: "post-harvest",
    title: "Post-harvest handling",
    description: "Dry, clean, grade and store or sell the produce.",
    start: harvestEnd ? addDays(harvestEnd, 1) : null,
    end: harvestEnd ? addDays(harvestEnd, 10) : null,
    resources: ["Storage / transport"],
    estimatedCost: costFor(c, "other"),
    actions: ["Record yield and sale price"],
  });

  out.sort((a, b) => (a.start ?? "9999").localeCompare(b.start ?? "9999"));
  const activities = sequenceActivities(out);
  const harvest = activities.find((a) => a.id === "harvest");
  return {
    activities,
    harvestStart: harvest ? harvest.start : harvestStart,
    harvestEnd: harvest ? harvest.end : harvestEnd,
    basis,
  };
}

/**
 * Puts the activities one after another: each one starts after the day the one
 * before it ends. Sowing is the anchor, so its date is kept: the tasks before
 * it are chained backwards into the days leading up to sowing, and the tasks
 * after it are chained forwards. Durations are kept, and a start is only moved
 * when it would otherwise overlap the task before it.
 */
export function sequenceActivities(activities: TimelineActivity[]): TimelineActivity[] {
  const out = activities.map((a) => ({ ...a }));
  const sowing = out.findIndex((a) => a.id === "sowing" && isIsoDate(a.start));
  if (sowing > 0) {
    // Backwards from sowing: every earlier task ends the day before the next one starts.
    let nextStart = out[sowing].start!;
    for (let i = sowing - 1; i >= 0; i--) {
      const a = out[i];
      if (!isIsoDate(a.start) || !isIsoDate(a.end)) continue;
      const duration = Math.max(0, daysBetween(a.start, a.end));
      const end = addDays(nextStart, -1);
      const start = addDays(end, -duration);
      out[i] = { ...a, start, end };
      nextStart = start;
    }
  }
  let previousEnd: string | null = null;
  for (let i = sowing > -1 ? sowing : 0; i < out.length; i++) {
    const a = out[i];
    if (!isIsoDate(a.start)) continue;
    const start = previousEnd && a.start <= previousEnd ? addDays(previousEnd, 1) : a.start;
    const end = isIsoDate(a.end) && a.end < start ? start : a.end;
    out[i] = { ...a, start, end };
    previousEnd = isIsoDate(end) ? end : start;
  }
  return out;
}

/** Checks an edited timeline from the supervisor. Returns the problems, or []. */
export function validateActivities(activities: unknown): string[] {
  if (!Array.isArray(activities) || !activities.length) return ["The timeline needs at least one activity."];
  const problems: string[] = [];
  const ids = new Set<string>();
  let previous: { label: string; title: string; start: string; end: string | null } | null = null;
  activities.forEach((a: any, i) => {
    const n = `Activity ${i + 1}`;
    if (!a || typeof a !== "object") return problems.push(`${n} is invalid.`);
    if (!a.id || typeof a.id !== "string" || a.id.length > 60) problems.push(`${n} needs an id.`);
    else if (ids.has(a.id)) problems.push(`${n} repeats the id ${a.id}.`);
    else ids.add(a.id);
    const title = String(a.title ?? "").trim();
    if (!title) problems.push(`${n} needs a title.`);
    if (a.start !== null && !isIsoDate(a.start)) problems.push(`${n} has an invalid start date.`);
    if (a.end !== null && !isIsoDate(a.end)) problems.push(`${n} has an invalid end date.`);
    if (isIsoDate(a.start) && isIsoDate(a.end) && a.end < a.start) problems.push(`${n} ends before it starts.`);
    if (previous && isIsoDate(a.start)) {
      const boundary = previous.end ?? previous.start;
      if (a.start <= boundary) {
        problems.push(
          `${n} ("${title || "no title"}") starts on ${a.start}, before ${previous.label} ("${previous.title}") ends on ${boundary}. Each task must start after the previous task ends.`,
        );
      }
    }
    if (isIsoDate(a.start)) {
      previous = { label: n, title: title || "no title", start: a.start, end: isIsoDate(a.end) ? a.end : null };
    }
    if (a.estimatedCost !== null && a.estimatedCost !== undefined && !(Number(a.estimatedCost) >= 0)) {
      problems.push(`${n} has an invalid cost.`);
    }
  });
  return problems;
}

export function cleanActivities(activities: any[]): TimelineActivity[] {
  const text = (v: unknown, max = 2000) => String(v ?? "").trim().slice(0, max);
  const list = (v: unknown) => (Array.isArray(v) ? v.map((x) => text(x, 200)).filter(Boolean).slice(0, 20) : []);
  return activities.map((a) => ({
    id: text(a.id, 60),
    type: text(a.type || "custom", 40),
    title: text(a.title, 200),
    description: text(a.description),
    start: a.start ?? null,
    end: a.end ?? null,
    resources: list(a.resources),
    estimatedCost: a.estimatedCost === null || a.estimatedCost === undefined || a.estimatedCost === "" ? null : Number(a.estimatedCost),
    actions: list(a.actions),
    basis: text(a.basis || "Edited by supervisor", 500),
  }));
}
