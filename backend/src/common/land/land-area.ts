/**
 * Farm land accounting.
 *
 * A farmer registers their total landholding once (profile farmArea + unit).
 * Every crop allocates part of that land, so the areas of all live crops must
 * add up to no more than the registered total. These helpers convert the units
 * so those areas can be compared.
 */

export const AREA_UNITS = ["Acres", "Hectares", "Bigha", "Gunta", "Cents"] as const;

/** Acres per unit. A bigha differs by state, so it is never converted. */
const ACRES_PER_UNIT: Record<string, number> = {
  acre: 1,
  acres: 1,
  hectare: 1,
  hectares: 1 / 0.404686,
  gunta: 1 / 40,
  cent: 1 / 100,
  cents: 1 / 100,
};

export function isAreaUnit(unit: unknown): boolean {
  return typeof unit === "string" && AREA_UNITS.includes(unit as (typeof AREA_UNITS)[number]);
}

export function toAcres(area: number, unit: string): number | null {
  const factor = ACRES_PER_UNIT[String(unit || "acres").trim().toLowerCase()];
  return factor ? area * factor : null;
}

/** An area expressed in another unit, or null when the units cannot be reconciled. */
export function convertArea(area: number, from: string, to: string): number | null {
  const source = String(from || "Acres").trim().toLowerCase();
  const target = String(to || "Acres").trim().toLowerCase();
  if (source === target) return area;
  const acres = toAcres(area, source);
  if (acres === null) return null;
  if (target === "acres" || target === "acre") return acres;
  const factor = ACRES_PER_UNIT[target];
  return factor ? acres / factor : null;
}

/** "9", "9.5 Acres", "2-5 Acres" (an old price band) all read as their leading number. */
export function parseArea(value: unknown): number | null {
  const match = String(value ?? "").trim().match(/^([0-9]+(?:\.[0-9]+)?)/);
  if (!match) return null;
  const area = Number(match[1]);
  return Number.isFinite(area) && area > 0 ? area : null;
}

export interface RegisteredLand {
  area: number;
  unit: string;
}

/**
 * The farmer's registered landholding, from the saved profile. Older profiles
 * wrote the unit into the value ("5 Acres"), so the suffix wins over the unit field.
 */
export function registeredLand(profile: any): RegisteredLand | null {
  const land = profile?.landDetails ?? profile?.farmDetails ?? {};
  const raw = profile?.farmArea ?? land.totalAcreage ?? land.area ?? profile?.landSize;
  const area = parseArea(raw);
  if (area === null) return null;
  const written = String(raw ?? "").trim();
  const unit = /acres?$/i.test(written)
    ? "Acres"
    : isAreaUnit(profile?.farmAreaUnit)
      ? String(profile.farmAreaUnit)
      : "Acres";
  return { area, unit };
}

/** Crop plans that still occupy the farmer's land. Completed and cancelled plans release it. */
export const LIVE_PLAN_STATUSES: readonly string[] = [
  "draft",
  "pending_supervisor",
  "changes_requested",
  "pending_farmer",
  "revision_requested",
  "active",
];

/** Legacy crop rows that still occupy land. Harvested crops release it. */
export const LIVE_CROP_STATUSES: readonly string[] = ["planned", "sown", "growing", "ready"];

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/** Two decimals, without trailing zeros, for messages. */
export const areaText = (value: number) => String(round2(value));

export { round2 as roundArea };
