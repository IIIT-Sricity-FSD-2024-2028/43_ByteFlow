/**
 * Region-specific season lookup. Fallback order: district, zone, state, national.
 * State-wide rows (no district list) apply to every district of that state
 * except the ones they exclude.
 */

export interface CalendarRow {
  id?: number;
  cropId: string;
  level: "district" | "zone" | "state" | "national";
  state: string | null;
  districts: string[];
  excludeDistricts: string[];
  season: string;
  sowStart: string;
  sowEnd: string;
  durationText: string | null;
  waterRegime: "irrigated" | "rainfed" | null;
  variety: string | null;
  provisional: boolean;
  note: string | null;
  sourceTitle: string;
  sourceUrl: string;
  verifiedOn?: string;
}

export interface FarmPlace {
  state?: string | null;
  district?: string | null;
}

const LEVEL_RANK = { district: 0, zone: 1, state: 2, national: 3 } as const;

/** Lower-case letters and digits only, with doubled letters collapsed ("Tiruchirappalli" = "Tiruchirapalli"). */
export function placeKey(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .replace(/(.)\1+/g, "$1")
    .replace(/district$/, "");
}

const DISTRICT_ALIASES: Record<string, string> = {
  [placeKey("Trichy")]: placeKey("Tiruchirapalli"),
  [placeKey("Tuticorin")]: placeKey("Thoothukudi"),
  [placeKey("The Nilgiris")]: placeKey("Nilgiris"),
  [placeKey("Tirupur")]: placeKey("Tiruppur"),
  [placeKey("Kanchipuram")]: placeKey("Kancheepuram"),
};

export const districtKey = (value: unknown) => {
  const key = placeKey(value);
  return DISTRICT_ALIASES[key] ?? key;
};

export function samePlace(a: unknown, b: unknown): boolean {
  const ka = districtKey(a);
  return Boolean(ka) && ka === districtKey(b);
}

export interface SeasonOption {
  season: string;
  level: CalendarRow["level"];
  provisional: boolean;
  rows: CalendarRow[];
}

export interface SeasonLookup {
  level: CalendarRow["level"] | "none";
  seasons: SeasonOption[];
  /** Read-only when exactly one season applies. */
  locked: boolean;
  note: string | null;
}

export function lookupSeasons(rows: CalendarRow[], place: FarmPlace): SeasonLookup {
  const hasState = Boolean(placeKey(place.state));
  const hasDistrict = Boolean(placeKey(place.district));

  const matches = rows.filter((row) => {
    if (row.level === "national") return false;
    if (!hasState || !samePlace(row.state, place.state)) return false;
    if (row.districts.length) return hasDistrict && row.districts.some((d) => samePlace(d, place.district));
    return !(hasDistrict && row.excludeDistricts.some((d) => samePlace(d, place.district)));
  });
  const used = matches.length ? matches : rows.filter((row) => row.level === "national");

  const bySeason = new Map<string, SeasonOption>();
  for (const row of used) {
    const option = bySeason.get(row.season) ?? { season: row.season, level: row.level, provisional: false, rows: [] };
    option.rows.push(row);
    if (LEVEL_RANK[row.level] < LEVEL_RANK[option.level]) option.level = row.level;
    option.provisional = option.provisional || row.provisional || row.level === "national";
    bySeason.set(row.season, option);
  }
  const seasons = [...bySeason.values()].sort(
    (a, b) => a.rows[0].sowStart.localeCompare(b.rows[0].sowStart) || a.season.localeCompare(b.season),
  );
  const level = seasons.length
    ? seasons.reduce<CalendarRow["level"]>((best, s) => (LEVEL_RANK[s.level] < LEVEL_RANK[best] ? s.level : best), "national")
    : "none";

  let note: string | null = null;
  if (!seasons.length) {
    note = !hasState
      ? "Add your farm's state and district in your profile to see regional seasons."
      : "No verified crop calendar for this crop in your area yet. Your supervisor must verify the season and sowing date.";
  } else if (level === "national") {
    note = "Only a national calendar is available. It is provisional and needs supervisor verification.";
  } else if (!hasDistrict && rows.some((row) => row.districts.length && samePlace(row.state, place.state))) {
    note = "Add your district in your profile: some seasons for this crop apply only to certain districts.";
  }
  return { level, seasons, locked: seasons.length === 1, note };
}
