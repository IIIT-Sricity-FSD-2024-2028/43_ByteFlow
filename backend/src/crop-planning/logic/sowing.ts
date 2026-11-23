import { addDays, daysBetween, formatDate, isIsoDate, todayIst } from "./dates";

/**
 * Sowing-date check. The frontend copy lives in
 * frontend/src/features/cropPlanning/logic/sowing.js and must stay identical.
 */

export const MAX_DAYS_AHEAD = 365;

export interface SowingWindow {
  start: string; // MM-DD
  end: string; // MM-DD; earlier than start when the window crosses the new year
}

export interface DatedWindow {
  start: string;
  end: string;
}

export type SowingStatus = "within" | "early" | "late" | "invalid" | "unknown";

export interface SowingCheck {
  status: SowingStatus;
  message: string;
  window: DatedWindow | null;
  daysOff: number;
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
/** '02-29' is the end of February; outside leap years that is the 28th. */
const onYear = (y: number, md: string) => `${y}-${md === "02-29" && !isLeap(y) ? "02-28" : md}`;

/** The window occurrences around a date: the one starting the year before, that year and the next. */
export function windowOccurrences(date: string, w: SowingWindow): DatedWindow[] {
  const year = Number(date.slice(0, 4));
  const crosses = w.end < w.start;
  return [year - 1, year, year + 1].map((y) => ({
    start: onYear(y, w.start),
    end: onYear(crosses ? y + 1 : y, w.end),
  }));
}

/** Rejects dates that cannot be planned: malformed, in the past, or more than a year ahead. */
export function validateSowingDate(date: unknown, today = todayIst()): string | null {
  if (!isIsoDate(date)) return "Enter a valid sowing date.";
  if (date < today) return "The sowing date cannot be in the past.";
  if (date > addDays(today, MAX_DAYS_AHEAD)) return "Plan at most one year ahead.";
  return null;
}

/** Checks a date against one or more windows of the chosen season. */
export function checkSowingDate(date: string, windows: SowingWindow[], today = todayIst()): SowingCheck {
  const invalid = validateSowingDate(date, today);
  if (invalid) return { status: "invalid", message: invalid, window: null, daysOff: 0 };
  if (!windows.length) {
    return {
      status: "unknown",
      message: "No verified sowing window for this crop and season in your area. Your supervisor will verify the date.",
      window: null,
      daysOff: 0,
    };
  }

  let best: { window: DatedWindow; days: number; side: "early" | "late" } | null = null;
  for (const w of windows) {
    for (const occ of windowOccurrences(date, w)) {
      if (date >= occ.start && date <= occ.end) {
        return {
          status: "within",
          message: `Within the recommended window (${formatDate(occ.start)} – ${formatDate(occ.end)}).`,
          window: occ,
          daysOff: 0,
        };
      }
      const early = daysBetween(date, occ.start);
      const late = daysBetween(occ.end, date);
      const candidate = early > 0 ? { window: occ, days: early, side: "early" as const } : { window: occ, days: late, side: "late" as const };
      if (!best || candidate.days < best.days) best = candidate;
    }
  }
  const { window, days, side } = best!;
  return {
    status: side,
    message:
      `${days} day${days === 1 ? "" : "s"} ${side === "early" ? "before" : "after"} the recommended window ` +
      `(${formatDate(window.start)} – ${formatDate(window.end)}).`,
    window,
    daysOff: days,
  };
}

/**
 * The next time a window is open on or after `from`: the occurrence that has
 * not ended yet, starting no earlier than `from`. Used to limit the sowing
 * date picker to the season's window and to find crops to sow after a harvest.
 */
export function nextOccurrence(from: string, windows: SowingWindow[]): DatedWindow | null {
  let best: DatedWindow | null = null;
  for (const w of windows) {
    for (const occ of windowOccurrences(from, w)) {
      if (occ.end < from) continue;
      const open = { start: occ.start < from ? from : occ.start, end: occ.end };
      if (!best || open.start < best.start) best = open;
    }
  }
  return best;
}

export interface SeasonWindows {
  season: string;
  windows: SowingWindow[];
}

export interface SeasonPick {
  /** The season the date falls in; when it fits none, the season with the nearest window. */
  season: string | null;
  /** Every season whose window contains the date (more than one only where windows overlap). */
  matching: string[];
  check: SowingCheck;
}

/**
 * The farmer gives only a sowing date; the season is the one whose window
 * contains it. A date outside every window keeps the nearest season and is
 * reported early or late, so the farmer is warned (never silently moved).
 * `preferred` picks between seasons only when the date is in both.
 */
export function seasonForDate(date: string, seasons: SeasonWindows[], preferred?: string | null, today = todayIst()): SeasonPick {
  if (!seasons.length) return { season: null, matching: [], check: checkSowingDate(date, [], today) };
  const checks = seasons.map((s) => ({ season: s.season, check: checkSowingDate(date, s.windows, today) }));
  if (checks[0].check.status === "invalid") return { season: null, matching: [], check: checks[0].check };
  const within = checks.filter((c) => c.check.status === "within");
  if (within.length) {
    const chosen = within.find((c) => c.season === preferred) ?? within[0];
    const { window } = chosen.check;
    return {
      season: chosen.season,
      matching: within.map((c) => c.season),
      check: {
        ...chosen.check,
        message: `${formatDate(date)} is in the ${chosen.season} sowing window (${formatDate(window!.start)} – ${formatDate(window!.end)}).`,
      },
    };
  }
  const nearest = checks.reduce((best, c) => (c.check.daysOff < best.check.daysOff ? c : best));
  const { window, daysOff, status } = nearest.check;
  return {
    season: nearest.season,
    matching: [],
    check: {
      ...nearest.check,
      message:
        `${formatDate(date)} is outside every sowing window for this crop. The nearest is ${nearest.season} ` +
        `(${formatDate(window!.start)} – ${formatDate(window!.end)}): your date is ${daysOff} day${daysOff === 1 ? "" : "s"} ` +
        `${status === "early" ? "before it opens" : "after it closes"}.`,
    },
  };
}

/** Risks shown with an out-of-window date. General statements, not crop-specific claims. */
export function sowingRisks(status: SowingStatus): string[] {
  if (status === "early" || status === "late") {
    return [
      "The crop's growth stages may meet weather the crop calendar avoids (rain, heat or cold at the wrong stage).",
      "Germination, pest pressure and yield can differ from what the calendar was written for.",
      "Water may not be available when the crop needs it most.",
    ];
  }
  return [];
}
