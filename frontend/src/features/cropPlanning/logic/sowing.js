// Same rules as backend/src/crop-planning/logic/sowing.ts (the backend checks again on save).

const DAY_MS = 86400000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MAX_DAYS_AHEAD = 365;

const toDay = (iso) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;
const fromDay = (day) => new Date(day * DAY_MS).toISOString().slice(0, 10);
export const addDays = (iso, days) => fromDay(toDay(iso) + days);
const daysBetween = (from, to) => toDay(to) - toDay(from);

export function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function todayIst(now = new Date()) {
  return new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 10);
}

export function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

function windowOccurrences(date, w) {
  const year = Number(date.slice(0, 4));
  const crosses = w.end < w.start;
  return [year - 1, year, year + 1].map((y) => ({ start: `${y}-${w.start}`, end: `${crosses ? y + 1 : y}-${w.end}` }));
}

export function validateSowingDate(date, today = todayIst()) {
  if (!isIsoDate(date)) return 'Enter a valid sowing date.';
  if (date < today) return 'The sowing date cannot be in the past.';
  if (date > addDays(today, MAX_DAYS_AHEAD)) return 'Plan at most one year ahead.';
  return null;
}

export function checkSowingDate(date, windows, today = todayIst()) {
  const invalid = validateSowingDate(date, today);
  if (invalid) return { status: 'invalid', message: invalid, window: null, daysOff: 0 };
  if (!windows.length) {
    return {
      status: 'unknown',
      message: 'No verified sowing window for this crop and season in your area. Your supervisor will verify the date.',
      window: null,
      daysOff: 0,
    };
  }
  let best = null;
  for (const w of windows) {
    for (const occ of windowOccurrences(date, w)) {
      if (date >= occ.start && date <= occ.end) {
        return {
          status: 'within',
          message: `Within the recommended window (${formatDate(occ.start)} – ${formatDate(occ.end)}).`,
          window: occ,
          daysOff: 0,
        };
      }
      const early = daysBetween(date, occ.start);
      const late = daysBetween(occ.end, date);
      const candidate = early > 0 ? { window: occ, days: early, side: 'early' } : { window: occ, days: late, side: 'late' };
      if (!best || candidate.days < best.days) best = candidate;
    }
  }
  return {
    status: best.side,
    message: `${best.days} day${best.days === 1 ? '' : 's'} ${best.side === 'early' ? 'before' : 'after'} the recommended window (${formatDate(best.window.start)} – ${formatDate(best.window.end)}).`,
    window: best.window,
    daysOff: best.days,
  };
}
