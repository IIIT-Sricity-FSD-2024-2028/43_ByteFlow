/**
 * Small helpers shared by the Superuser support-management screens.
 *
 * Everything here is presentation-only: no fetching, no state. Keeping the unit
 * conversions in one place means the SLA page, the dashboard and the analytics
 * page all render "1h 30m" the same way.
 */

export const ORG_TIMEZONES = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'UTC',
  'Europe/London',
  'America/New_York',
];

export const WEEKDAYS = [
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
  { value: 7, label: 'Sunday', short: 'Sun' },
];

/** 90 -> "1h 30m", 45 -> "45m", 2880 -> "2d". Null/undefined -> "—". */
export function formatMinutes(value) {
  const minutes = Number(value);
  if (value === null || value === undefined || value === '' || !Number.isFinite(minutes) || minutes < 0) {
    return '—';
  }
  if (minutes === 0) return '0m';
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = Math.round(minutes % 60);
  if (days > 0) return hours ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return mins ? `${hours}h ${mins}m` : `${hours}h`;
  return `${mins}m`;
}

/** Integer with the viewer's thousand separator; never "NaN". */
export function formatNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toLocaleString() : '0';
}

/** 3 of 12 -> 25. Rounded, clamped to 0..100. */
export function percent(part, total) {
  const value = Number(part);
  const whole = Number(total);
  if (!Number.isFinite(value) || !Number.isFinite(whole) || whole <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((value / whole) * 100)));
}

/** "09:00:00" -> "09:00" for <input type="time">. */
export function toTimeInput(value) {
  const text = String(value || '');
  const match = /^(\d{2}):(\d{2})/.exec(text);
  return match ? `${match[1]}:${match[2]}` : '';
}

/** "09:00" stays "09:00"; the DTO accepts HH:MM or HH:MM:SS. */
export function fromTimeInput(value) {
  return String(value || '').trim();
}

/** "1,2,3,4,5,6" -> [1,2,3,4,5,6] (unknown tokens dropped, sorted). */
export function parseBusinessDays(value) {
  return String(value || '')
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((day) => Number.isInteger(day) && day >= 1 && day <= 7)
    .filter((day, index, list) => list.indexOf(day) === index)
    .sort((a, b) => a - b);
}

/** [1,2,3] -> "1,2,3" (the DTO rejects an empty list, so callers validate first). */
export function serializeBusinessDays(days) {
  return parseBusinessDays((Array.isArray(days) ? days : []).join(',')).join(',');
}

export function isBusinessDay(days, weekday) {
  return parseBusinessDays(days).includes(Number(weekday));
}

/** YYYY-MM-DD for <input type="date"> in the viewer's local calendar. */
export function toDateInput(date = new Date()) {
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return '';
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Today minus `days`, as YYYY-MM-DD. */
export function daysAgoInput(days) {
  const date = new Date();
  date.setDate(date.getDate() - Number(days || 0));
  return toDateInput(date);
}

/** "2026-11-01" -> "2026-11-01T00:00:00" (start of the local day). */
export function startOfDayIso(dateInput) {
  return dateInput ? `${dateInput}T00:00:00` : '';
}

/** "2026-11-01" -> "2026-11-01T23:59:59" (end of the local day). */
export function endOfDayIso(dateInput) {
  return dateInput ? `${dateInput}T23:59:59` : '';
}

/** Never show a raw "Error: ..." stack to an admin. */
export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const message = error?.message || error?.response?.data?.message || '';
  return String(message || fallback).trim();
}

/** Read the first present key — the API mixes snake_case and nested DTOs. */
export function pick(source, ...keys) {
  if (!source) return undefined;
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
}

/** True when the user row is usable for assignment (status === 'active'). */
export function agentIsActive(agent) {
  if (!agent) return false;
  if (typeof agent.isActive === 'boolean') return agent.isActive;
  return String(agent.status || '').toLowerCase() === 'active';
}

/** Workload counts, accepting the nested `workload` object the API returns. */
export function agentWorkload(agent) {
  const workload = agent?.workload || {};
  const open = Number(workload.open ?? agent?.openTickets ?? 0) || 0;
  const inProgress = Number(workload.inProgress ?? agent?.inProgressTickets ?? 0) || 0;
  const waiting = Number(workload.waiting ?? agent?.waitingTickets ?? 0) || 0;
  const resolved = Number(workload.resolved ?? agent?.resolvedTickets ?? 0) || 0;
  const closed = Number(workload.closed ?? agent?.closedTickets ?? 0) || 0;
  const active = Number.isFinite(Number(workload.active)) ? Number(workload.active) : open + inProgress + waiting;
  // Server-side SLA figures (brief §10C). null means "no data yet", not zero.
  const overdue = Number(workload.overdue ?? 0) || 0;
  const avgFirstResponseMinutes =
    workload.avgFirstResponseMinutes === null || workload.avgFirstResponseMinutes === undefined
      ? null
      : Number(workload.avgFirstResponseMinutes);
  const avgResolutionMinutes =
    workload.avgResolutionMinutes === null || workload.avgResolutionMinutes === undefined
      ? null
      : Number(workload.avgResolutionMinutes);
  return {
    open,
    inProgress,
    waiting,
    resolved,
    closed,
    active,
    overdue,
    avgFirstResponseMinutes,
    avgResolutionMinutes,
  };
}

/** Human status for an agent row: Active / Deactivated. */
export function agentStatusLabel(agent) {
  return agentIsActive(agent) ? 'Active' : 'Deactivated';
}

/** Sort agents: active first, then most open work, then name. */
export function sortAgents(agents = []) {
  return [...agents].sort((a, b) => {
    const activeDiff = Number(agentIsActive(b)) - Number(agentIsActive(a));
    if (activeDiff !== 0) return activeDiff;
    const workloadDiff = agentWorkload(b).active - agentWorkload(a).active;
    if (workloadDiff !== 0) return workloadDiff;
    return String(a.name || '').localeCompare(String(b.name || ''));
  });
}

/**
 * Copy text without assuming a secure context. Returns true on success so the
 * caller can say "Copied" instead of silently pretending.
 */
export async function copyText(text) {
  const value = String(text ?? '');
  if (!value) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', 'readonly');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

/** Title-case a status/enum for display when no label map exists. */
export function labelize(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}
