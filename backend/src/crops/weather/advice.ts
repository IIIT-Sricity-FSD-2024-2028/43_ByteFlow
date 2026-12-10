// Compares the forecast with upcoming work. It only suggests; people change timelines.
import { addDays, daysBetween, formatDate } from '../logic/dates';
import { TimelineActivity } from '../logic/timeline';
import { ForecastDay } from './forecast.client';

/** Weather that gets in the way of each kind of work: rain in mm a day, gusts in km/h, temperature in °C. */
export const WORK_LIMITS: Record<string, { rain?: number; gust?: number; heat?: number }> = {
  'land-preparation': { rain: 15 },
  sowing: { rain: 35, heat: 40 },
  fertilizer: { rain: 10 },
  'pest-control': { rain: 5, gust: 20 },
  weeding: { rain: 15 },
  harvesting: { rain: 5, gust: 40 },
  'post-harvest': { rain: 5 },
  irrigation: { rain: 15 },
};
// Longer windows leave room to choose a day, so they get a note rather than a new date.
const MOVABLE_DAYS = 10;
const CERTAIN_DAYS = 3;

export function problemOn(day: ForecastDay, type: string): string | null {
  const limit = WORK_LIMITS[type];
  if (!limit) return null;
  if (limit.rain !== undefined && (day.rainMm ?? 0) >= limit.rain) return `${day.rainMm} mm of rain`;
  if (limit.gust !== undefined && (day.windGustKmh ?? 0) >= limit.gust) return `gusts of ${day.windGustKmh} km/h`;
  if (limit.heat !== undefined && (day.maxTemp ?? 0) >= limit.heat) return `${day.maxTemp}°C`;
  return null;
}

export interface Conflict {
  activityId: string;
  title: string;
  date: string;
  problem: string;
  advice: string;
  suggestedStart: string | null;
  lowerConfidence: boolean;
}

export function findConflicts(activities: (TimelineActivity & { done?: boolean })[], days: ForecastDay[], today: string): Conflict[] {
  const forecast = days.filter((d) => d.date >= today);
  return activities.flatMap((a): Conflict[] => {
    if (a.done || !a.start) return [];
    const end = a.end ?? a.start;
    const hit = forecast.find((d) => d.date >= a.start! && d.date <= end && problemOn(d, a.type));
    if (!hit) return [];
    const problem = problemOn(hit, a.type)!;
    const base = { activityId: a.id, title: a.title, date: hit.date, problem, lowerConfidence: daysBetween(today, hit.date) > CERTAIN_DAYS };
    if (a.type === 'irrigation') return [{ ...base, suggestedStart: null, advice: `Rain is expected; hold irrigation around ${formatDate(hit.date)}.` }];
    const length = daysBetween(a.start, end);
    if (length >= MOVABLE_DAYS) return [{ ...base, suggestedStart: null, advice: `Avoid ${formatDate(hit.date)}; there are other days in this window.` }];
    const clear = forecast.find((d) => d.date > a.start! && forecast
      .filter((x) => x.date >= d.date && x.date <= addDays(d.date, length)).every((x) => !problemOn(x, a.type)));
    return [{
      ...base,
      suggestedStart: clear?.date ?? null,
      advice: clear ? `Consider starting on ${formatDate(clear.date)}, the next clear day in the forecast.` : 'No clear day appears in the forecast yet. Check again before changing dates.',
    }];
  });
}

/**
 * The timeline with conflicting work moved. Unfinished work after it is pushed later only where it would
 * overlap, keeping its length; earlier work is never rearranged. A draft for the supervisor to check.
 */
export function suggestTimeline(activities: (TimelineActivity & { done?: boolean; overdue?: boolean })[], conflicts: Conflict[]): TimelineActivity[] {
  let previousEnd = '';
  let moving = false;
  return activities.map(({ done, overdue: _overdue, ...a }) => {
    const to = done ? null : conflicts.find((c) => c.activityId === a.id)?.suggestedStart;
    let start = to ?? a.start;
    if (to) moving = true;
    if (moving && !done && start && start <= previousEnd) start = addDays(previousEnd, 1);
    const end = start && a.start && a.end ? addDays(start, daysBetween(a.start, a.end)) : a.end;
    if (start) previousEnd = end ?? start;
    return { ...a, start, end };
  });
}
