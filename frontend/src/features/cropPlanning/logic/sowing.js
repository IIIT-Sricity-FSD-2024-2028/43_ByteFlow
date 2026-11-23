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

const FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const LAST_DAY = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** '10-01'..'12-31' -> 'October – December' (same as the backend's formatWindow). */
export function formatWindow(start, end) {
  const [sm, sd] = start.split('-').map(Number);
  const [em, ed] = end.split('-').map(Number);
  if (sd === 1 && ed === LAST_DAY[em - 1]) return sm === em ? FULL_MONTHS[sm - 1] : `${FULL_MONTHS[sm - 1]} – ${FULL_MONTHS[em - 1]}`;
  return `${sd} ${MONTHS[sm - 1]} – ${ed} ${MONTHS[em - 1]}`;
}

export function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
// '02-29' is the end of February; outside leap years that is the 28th.
const onYear = (y, md) => `${y}-${md === '02-29' && !isLeap(y) ? '02-28' : md}`;

function windowOccurrences(date, w) {
  const year = Number(date.slice(0, 4));
  const crosses = w.end < w.start;
  return [year - 1, year, year + 1].map((y) => ({ start: onYear(y, w.start), end: onYear(crosses ? y + 1 : y, w.end) }));
}

/**
 * The next time a window is open on or after `from` (same as the backend's
 * nextOccurrence): the occurrence that has not ended yet, starting no earlier
 * than `from`. Only this one occurrence is offered for sowing.
 */
export function nextOccurrence(from, windows) {
  let best = null;
  for (const w of windows) {
    for (const occ of windowOccurrences(from, w)) {
      if (occ.end < from) continue;
      const open = { start: occ.start < from ? from : occ.start, end: occ.end };
      if (!best || open.start < best.start) best = open;
    }
  }
  return best;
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

/**
 * The farmer gives only a sowing date; the season is the one whose window
 * contains it. Outside every window the nearest season is kept and the date is
 * reported early or late. `preferred` only chooses between overlapping seasons.
 */
export function seasonForDate(date, seasons, preferred, today = todayIst()) {
  if (!seasons.length) return { season: null, matching: [], check: checkSowingDate(date, [], today) };
  const checks = seasons.map((s) => ({ season: s.season, check: checkSowingDate(date, s.windows, today) }));
  if (checks[0].check.status === 'invalid') return { season: null, matching: [], check: checks[0].check };
  const within = checks.filter((c) => c.check.status === 'within');
  if (within.length) {
    const chosen = within.find((c) => c.season === preferred) || within[0];
    const { window } = chosen.check;
    return {
      season: chosen.season,
      matching: within.map((c) => c.season),
      check: {
        ...chosen.check,
        message: `${formatDate(date)} is in the ${chosen.season} sowing window (${formatDate(window.start)} – ${formatDate(window.end)}).`,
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
        `(${formatDate(window.start)} – ${formatDate(window.end)}): your date is ${daysOff} day${daysOff === 1 ? '' : 's'} ` +
        `${status === 'early' ? 'before it opens' : 'after it closes'}.`,
    },
  };
}
