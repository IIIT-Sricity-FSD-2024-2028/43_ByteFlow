// The one wage calculation (decision D2). A day is eight hours. Approved attendance earns 90% of the
// agreed hourly rate and is guaranteed; approved task hours add a 10% incentive, never for more hours
// than were attended; tips are added. Where a Super Admin has recorded a rule for the farm's state, the
// guaranteed pay is topped up to its minimum wage and its overtime rate applies. No rate is built in.
export const ATTENDANCE_WEIGHT = 0.9;
export const TASK_WEIGHT = 0.1;
export const DAY_HOURS = 8;
export const WAGE_VERSION = 'attendance-90-task-10-v3';

export const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export interface DayWorked { id: number; date: string; hours: number; dailyWage: number }
export interface TaskDone { id: number; title: string; date: string; hours: number; dailyWage: number; tip: number }
/** Hours already settled by earlier payments for the same employment. */
export interface Earlier { attendedHours: number; incentiveHours: number }
export interface Rule { state: string; effectiveFrom: string; minimumDailyWage: number | null; dailyHours: number | null; weeklyHours: number | null; overtimeMultiplier: number | null; source: string }

export const ruleOn = (rules: Rule[], date: string) =>
  rules.filter((r) => r.effectiveFrom <= date).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] ?? null;

// Monday of the week, to apply a weekly limit.
const weekOf = (date: string) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

/** Splits each session into regular and overtime hours. `others` are approved sessions outside this payment. */
export function splitHours(days: DayWorked[], rules: Rule[], others: { id: number; date: string; hours: number }[] = []) {
  const chosen = new Set(days.map((d) => d.id));
  const onDay = new Map<string, number>();
  const inWeek = new Map<string, number>();
  const regular = new Map<number, number>();
  for (const s of [...days, ...others.filter((o) => !chosen.has(o.id))].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)) {
    const rule = ruleOn(rules, s.date);
    const week = weekOf(s.date);
    const left = Math.min((rule?.dailyHours ?? DAY_HOURS) - (onDay.get(s.date) ?? 0), (rule?.weeklyHours ?? Infinity) - (inWeek.get(week) ?? 0));
    const hours = round(Math.max(0, Math.min(s.hours, left)));
    onDay.set(s.date, (onDay.get(s.date) ?? 0) + hours);
    inWeek.set(week, (inWeek.get(week) ?? 0) + hours);
    regular.set(s.id, hours);
  }
  return days.map((d) => ({ ...d, regularHours: regular.get(d.id)!, overtimeHours: round(d.hours - regular.get(d.id)!) }));
}

export function calculateWage(days: DayWorked[], tasks: TaskDone[], earlier: Earlier = { attendedHours: 0, incentiveHours: 0 },
  rules: Rule[] = [], others: { id: number; date: string; hours: number }[] = []) {
  const split = splitHours(days, rules, others).map((d) => {
    const rule = ruleOn(rules, d.date);
    const rate = d.dailyWage / DAY_HOURS;
    const floor = rule?.minimumDailyWage ? rule.minimumDailyWage / (rule.dailyHours ?? DAY_HOURS) : 0;
    const attendance = d.regularHours * rate * ATTENDANCE_WEIGHT;
    const topUp = Math.max(0, d.regularHours * floor - attendance);
    // Without a recorded overtime rate, overtime hours earn like other attended hours and are flagged.
    const overtimeRate = rule?.overtimeMultiplier ? Math.max(rate, floor) * rule.overtimeMultiplier : Math.max(rate * ATTENDANCE_WEIGHT, floor);
    return { ...d, attendance, topUp, overtime: d.overtimeHours * overtimeRate };
  });
  const total = (list: number[]) => round(list.reduce((sum, v) => sum + v, 0));
  const attendedHours = total(days.map((d) => d.hours));
  // A task approved after its days were paid can still use those hours, but no hour earns twice.
  let available = round(Math.max(0, earlier.attendedHours + attendedHours - earlier.incentiveHours));
  const lines = tasks.map((t) => {
    const incentiveHours = round(Math.min(t.hours, available));
    available = round(available - incentiveHours);
    return { ...t, incentiveHours };
  });
  const attendanceAmount = total(split.map((d) => d.attendance));
  const overtimeAmount = total(split.map((d) => d.overtime));
  const minimumTopUp = total(split.map((d) => d.topUp));
  const guaranteed = round(attendanceAmount + overtimeAmount + minimumTopUp);
  const taskAmount = total(lines.map((t) => (t.incentiveHours * t.dailyWage / DAY_HOURS) * TASK_WEIGHT));
  const tips = total(tasks.map((t) => t.tip));
  const used = [...new Set(days.map((d) => ruleOn(rules, d.date)).filter((r): r is Rule => !!r))];
  const overtimeHours = total(split.map((d) => d.overtimeHours));
  const flags = [
    ...(days.some((d) => !ruleOn(rules, d.date)?.minimumDailyWage) ? ['No minimum wage is recorded for this work, so it has not been checked.'] : []),
    ...(overtimeHours > 0 && split.some((d) => d.overtimeHours > 0 && !ruleOn(rules, d.date)?.overtimeMultiplier) ? ['No overtime rate is recorded; overtime hours are paid at the ordinary attendance rate.'] : []),
  ];
  const dates = [...days.map((d) => d.date), ...tasks.map((t) => t.date)].sort();
  return {
    version: WAGE_VERSION, attendedHours, regularHours: total(split.map((d) => d.regularHours)), overtimeHours,
    taskHours: total(tasks.map((t) => t.hours)), incentiveHours: total(lines.map((t) => t.incentiveHours)),
    daysAttended: new Set(days.map((d) => d.date)).size, attendanceAmount, overtimeAmount, minimumTopUp, guaranteed, taskAmount, tips,
    total: round(guaranteed + taskAmount + tips), rules: used, flags,
    periodStart: dates[0] ?? null, periodEnd: dates.at(-1) ?? null,
    days: split.map(({ attendance: _a, topUp: _t, overtime: _o, ...d }) => d), tasks: lines,
  };
}
