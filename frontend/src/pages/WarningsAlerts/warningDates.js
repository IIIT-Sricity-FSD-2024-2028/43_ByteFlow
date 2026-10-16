/**
 * Warning date helpers.
 *
 * The Farmer Warnings & Alerts module ships with local fallback data (there is
 * no backend endpoint feeding it timestamps). Every date shown in the module is
 * therefore derived from the current date at render time instead of being
 * stored as a fixed literal. If a real API value is ever supplied, callers
 * should prefer it via `resolveTimestamp` / the `||` fallbacks used in the
 * pages.
 */
import { useEffect, useState } from 'react';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/** A Date offset from a base date (defaults to now), preserving time-of-day. */
export function dateFromNow(days = 0, hours = 0, from = new Date()) {
  return new Date(from.getTime() + days * DAY_MS + hours * HOUR_MS);
}

/** An ISO timestamp offset from a base date (defaults to now). */
export function timestampFromNow(days = 0, hours = 0, from = new Date()) {
  return dateFromNow(days, hours, from).toISOString();
}

/** Format as "17 Oct" (day + short month) for forecast-style text. */
export function formatDayMonth(date) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(date);
}

/** Format as "Oct 19, 2026" (short month, day, year) for parenthetical dates. */
export function formatMonthDayYear(date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

/** Prefer a real value when present, otherwise compute one relative to now. */
export function resolveTimestamp(value, fallbackDays = 0, fallbackHours = 0) {
  return value || timestampFromNow(fallbackDays, fallbackHours);
}

/** Stable YYYY-M-D key for the current calendar day. */
export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

/**
 * Re-renders subscribers when the calendar day rolls over, so relative dates
 * stay correct if the page is left open past midnight.
 */
export function useDayKey() {
  const [key, setKey] = useState(() => dayKey());

  useEffect(() => {
    let timer;
    const schedule = () => {
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(() => {
        setKey(dayKey());
        schedule();
      }, Math.max(1000, nextMidnight.getTime() - now.getTime() + 1000));
    };
    schedule();
    return () => clearTimeout(timer);
  }, []);

  return key;
}
