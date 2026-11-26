/**
 * The earliest and latest date each calendar accepts. Dates are YYYY-MM-DD in
 * the user's own time zone (toISOString would give yesterday before 5:30 in India).
 */
import { pad2 } from './formatters';

const DAYS = {
  leaveAhead: 60,
  leaveLength: 30, // counting both the first and last day
  planStartAhead: 90,
  visitAhead: 90,
  inspectionBackdate: 30,
  followUpAhead: 180,
  taskAhead: 365,
  sowingBack: 730,
  sowingAhead: 365,
  harvestAfterSowing: 730,
  timelineBeforeSowing: 60, // land preparation
  timelineAfterHarvest: 30,
  reportRange: 366,
};

const dayOf = (value) => String(value || '').match(/^\d{4}-\d{2}-\d{2}/)?.[0] || '';

export function today() {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function addDays(value, days) {
  const date = new Date(`${dayOf(value)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  date.setUTCDate(date.getUTCDate() + days);
  // A half-typed year such as 0002 still gives a four-digit result.
  return dayOf(date.toISOString());
}

const earliest = (...values) => values.filter(Boolean).sort()[0];

/** Widens limits so a date saved earlier never blocks editing the record. */
export function allowSaved({ min, max }, saved) {
  const day = dayOf(saved);
  if (!day) return { min, max };
  return { min: day < min ? day : min, max: day > max ? day : max };
}

export function isInRange(value, { min, max }) {
  return Boolean(value) && (!min || value >= min) && (!max || value <= max);
}

export function leaveStartLimits() {
  const currentDay = today();
  return { min: addDays(currentDay, 1), max: addDays(currentDay, DAYS.leaveAhead) };
}

export function leaveEndLimits(start) {
  const { min, max } = leaveStartLimits();
  return {
    min: start || min,
    max: start ? earliest(max, addDays(start, DAYS.leaveLength - 1)) : max,
  };
}

export function isValidLeaveDateRange(start, end) {
  return isInRange(start, leaveStartLimits()) && isInRange(end, leaveEndLimits(start));
}

export function planStartLimits() {
  return { min: today(), max: addDays(today(), DAYS.planStartAhead) };
}

export function visitRequestLimits() {
  return { min: today(), max: addDays(today(), DAYS.visitAhead) };
}

export function inspectionDoneLimits() {
  return { min: addDays(today(), -DAYS.inspectionBackdate), max: today() };
}

export function followUpLimits() {
  return { min: today(), max: addDays(today(), DAYS.followUpAhead) };
}

export function taskDeadlineLimits(min = today()) {
  return { min, max: addDays(today(), DAYS.taskAhead) };
}

export function sowingLimits() {
  return { min: addDays(today(), -DAYS.sowingBack), max: addDays(today(), DAYS.sowingAhead) };
}

/** `saved` can extend the latest date only: harvest never precedes sowing. */
export function harvestLimits(sowing, saved) {
  const start = dayOf(sowing) || today();
  const { max } = allowSaved({ min: start, max: addDays(start, DAYS.harvestAfterSowing) }, saved);
  return { min: start, max };
}

export function timelineLimits(crop) {
  const sowing = dayOf(crop?.sowingDate || crop?.plantingDate) || today();
  const harvest = dayOf(crop?.harvestDate);
  return {
    min: addDays(sowing, -DAYS.timelineBeforeSowing),
    max: harvest >= sowing
      ? addDays(harvest, DAYS.timelineAfterHarvest)
      : addDays(sowing, DAYS.harvestAfterSowing),
  };
}

/** From/To filters over past records. */
export function historyLimits(from, to) {
  return { from: { max: earliest(to, today()) }, to: { min: from || undefined, max: today() } };
}

export function reportLimits(from, to) {
  const limits = historyLimits(from, to);
  return { ...limits, to: { ...limits.to, max: earliest(from && addDays(from, DAYS.reportRange), today()) } };
}

export function historyMonthLimits() {
  return { max: today().slice(0, 7) };
}

/** Only the developer test-date bar. */
export function testDateLimits() {
  return { min: addDays(today(), -365), max: addDays(today(), 365) };
}
