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

/** The window occurrences around a date: the one starting the year before, that year and the next. */
export function windowOccurrences(date: string, w: SowingWindow): DatedWindow[] {
  const year = Number(date.slice(0, 4));
  const crosses = w.end < w.start;
  return [year - 1, year, year + 1].map((y) => ({
    start: `${y}-${w.start}`,
    end: `${crosses ? y + 1 : y}-${w.end}`,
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

/** Risks shown with an out-of-window date. General statements, not crop-specific claims. */
export function sowingRisks(status: SowingStatus): string[] {
  if (status === "early" || status === "late") {
    return [
      "The crop's growth stages may meet weather the regional calendar avoids (rain, heat or cold at the wrong stage).",
      "Germination, pest pressure and yield can differ from what the calendar was written for.",
      "Water may not be available when the crop needs it most.",
    ];
  }
  return [];
}
