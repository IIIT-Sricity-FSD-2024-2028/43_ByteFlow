/**
 * FarmOps System Plan Catalog
 * ------------------------------------------------------------------
 * These three plans are a FIXED, SYSTEM-LEVEL configuration owned by
 * FarmOps. They are NOT stored per-supervisor and supervisors can NOT
 * create, edit, delete or otherwise configure them.
 *
 * Every approved supervisor automatically offers exactly these three
 * plans. Capacity is tracked per (supervisor, plan) pair:
 *   - each plan  -> max 3 farmers
 *   - 3 plans    -> max 9 farmers per supervisor
 */

/** Maximum number of farmers that may be assigned to a single plan of a single supervisor. */
export const MAX_FARMERS_PER_PLAN = 3;

/** FarmOps always exposes exactly three plans. */
export const TOTAL_SYSTEM_PLANS = 3;

/** Derived hard cap of farmers a single supervisor can supervise (3 plans x 3 farmers). */
export const MAX_TOTAL_FARMERS_PER_SUPERVISOR =
  MAX_FARMERS_PER_PLAN * TOTAL_SYSTEM_PLANS;

export type SystemPlanCode = "standard" | "premium" | "advanced";

export interface SystemPlanTemplate {
  /** Stable 1-based ordinal of the plan (1, 2 or 3). */
  planNumber: number;
  /** Stable machine-readable identifier of the plan. */
  code: SystemPlanCode;
  title: string;
  description: string;
  services: string[];
  targetCrops: string[];
  duration: string;
  /** Base monthly price in INR, before any farm-size multiplier. */
  price: number;
  frequency: string;
  /**
   * Farm visits the plan includes in one calendar month. This is the
   * entitlement behind the farmer's "Request inspection" allowance, so it must
   * match the plan's advertised visit frequency.
   */
  visitsPerMonth: number;
  limitations: string;
}

/**
 * The single source of truth for FarmOps supervision plans.
 * Frozen at runtime so no module can mutate the catalog.
 */
export const SYSTEM_PLANS: readonly SystemPlanTemplate[] = Object.freeze([
  Object.freeze({
    planNumber: 1,
    code: "standard" as SystemPlanCode,
    title: "Standard Plan",
    description:
      "Essential crop supervision covering monthly crop monitoring, pest identification and soil fertilizer guidance for small to medium farms.",
    services: Object.freeze([
      "Weekly Farming Advice",
      "Crop Health Monitoring",
      "Fertilizer Recommendations",
      "Pest & Disease Guidance",
      "1 Monthly On-Site Farm Visit",
    ]) as unknown as string[],
    targetCrops: Object.freeze([
      "Wheat",
      "Rice",
      "Maize",
      "Cotton",
    ]) as unknown as string[],
    duration: "3 Months",
    price: 2500,
    frequency: "Weekly advice & 1 monthly farm visit",
    visitsPerMonth: 1,
    limitations: "Suitable for farms up to 10 acres.",
  }),
  Object.freeze({
    planNumber: 2,
    code: "premium" as SystemPlanCode,
    title: "Premium Plan",
    description:
      "Comprehensive end-to-end supervision including soil health restoration, irrigation planning, yield maximisation and priority support.",
    services: Object.freeze([
      "Bi-Weekly Farm Visits",
      "Organic Certification Guidance",
      "Custom Drip Irrigation Plan",
      "Yield Maximization Strategy",
      "Priority 24/7 Chat Support",
    ]) as unknown as string[],
    targetCrops: Object.freeze([
      "Vegetables",
      "Fruits",
      "Organic Wheat",
      "Pulses",
    ]) as unknown as string[],
    duration: "6 Months",
    price: 5500,
    frequency: "Bi-weekly visits & daily messaging support",
    visitsPerMonth: 2,
    limitations: "Suitable for farms up to 25 acres.",
  }),
  Object.freeze({
    planNumber: 3,
    code: "advanced" as SystemPlanCode,
    title: "Advanced Plan",
    description:
      "Expert agronomic advisory focused on soil nutrient analysis, precision farming, integrated pest management and sustainable crop rotation.",
    services: Object.freeze([
      "Soil Nutrient Analysis",
      "Precision Irrigation",
      "Integrated Pest Management",
      "Monthly Progress Reports",
      "Bi-Weekly Farm Visits",
    ]) as unknown as string[],
    targetCrops: Object.freeze([
      "Sugarcane",
      "Mustard",
      "Potato",
      "Vegetables",
    ]) as unknown as string[],
    duration: "4 Months",
    price: 4000,
    frequency: "Weekly check-ins & 2 farm visits per month",
    visitsPerMonth: 2,
    limitations: "Available within the standard service region only.",
  }),
]);

/**
 * Encode a (supervisor, plan) pair into a single stable numeric id.
 * `supervisorId * 10 + planNumber` is injective for planNumber in 1..3,
 * so a plan id can always be decoded back to its owner and ordinal.
 */
export function buildSupervisorPlanId(
  supervisorId: number,
  planNumber: number,
): number {
  return Number(supervisorId) * 10 + Number(planNumber);
}

export function decodeSupervisorPlanId(
  planId: number | string,
): { supervisorId: number; planNumber: number } | null {
  const id = Number(planId);
  if (!Number.isFinite(id) || id <= 0) return null;

  const planNumber = id % 10;
  const supervisorId = Math.floor(id / 10);
  if (supervisorId <= 0) return null;
  if (planNumber < 1 || planNumber > TOTAL_SYSTEM_PLANS) return null;

  return { supervisorId, planNumber };
}

export function getSystemPlanByNumber(
  planNumber: number,
): SystemPlanTemplate | undefined {
  return SYSTEM_PLANS.find((p) => p.planNumber === Number(planNumber));
}

export function getSystemPlanByCode(
  code: string,
): SystemPlanTemplate | undefined {
  const normalized = String(code || "")
    .trim()
    .toLowerCase();
  return SYSTEM_PLANS.find((p) => p.code === normalized);
}

/**
 * Best-effort resolution of a plan code from arbitrary legacy input
 * (a plan code, a plan title, or an ordinal). Used when migrating
 * historical records that referenced supervisor-authored plans.
 */
export function normalizePlanCode(value: unknown): SystemPlanCode | null {
  if (value === null || value === undefined) return null;

  const raw = String(value).trim().toLowerCase();
  if (!raw) return null;

  const byCode = getSystemPlanByCode(raw);
  if (byCode) return byCode.code;

  if (raw === "1" || raw === "2" || raw === "3") {
    const byNumber = getSystemPlanByNumber(Number(raw));
    if (byNumber) return byNumber.code;
  }

  // Legacy supervisor-authored titles mapped onto the closest system plan.
  if (raw.includes("premium")) return "premium";
  if (raw.includes("advanced") || raw.includes("agronomy")) return "advanced";
  if (raw.includes("standard") || raw.includes("basic")) return "standard";

  return null;
}

/** Returns a deep, mutation-safe copy of the three system plan templates. */
export function getSystemPlanTemplates(): SystemPlanTemplate[] {
  return SYSTEM_PLANS.map((plan) => ({
    ...plan,
    services: [...plan.services],
    targetCrops: [...plan.targetCrops],
  }));
}

/**
 * Monthly farm-visit allowance for a plan, by plan code first and by the
 * frequency text recorded on old supervision snapshots second (snapshots
 * created before visitsPerMonth existed only carry the wording).
 */
export function getPlanVisitsPerMonth(
  planCode?: string | null,
  frequency?: string | null,
): number {
  const byCode = getSystemPlanByCode(String(planCode || ""));
  if (byCode) return byCode.visitsPerMonth;

  const text = String(frequency || "").toLowerCase();
  if (/bi[- ]?weekly/.test(text)) return 2;
  if (/weekly/.test(text)) return 1;
  return 0;
}
