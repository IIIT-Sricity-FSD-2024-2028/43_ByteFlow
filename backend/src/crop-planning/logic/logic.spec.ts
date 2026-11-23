import { REF_CALENDARS, REF_CROPS, REF_ROTATION, REF_SOIL_RANGES, SOURCES } from "../reference/reference-data";
import { checkBudget, checkRotation, checkWater, rateSoil, toHectares } from "./checks";
import { CalendarRow, lookupSeasons } from "./season";
import { checkSowingDate, validateSowingDate } from "./sowing";
import { durationFromText, generateTimeline, validateActivities } from "./timeline";
import { TRANSITIONS, nextStatus } from "./transitions";

const rows: CalendarRow[] = REF_CALENDARS.map(({ source, ...r }) => ({
  ...r,
  sourceTitle: SOURCES[source].title,
  sourceUrl: SOURCES[source].url,
}));
const rowsOf = (cropId: string) => rows.filter((r) => r.cropId === cropId);
const crop = (id: string) => REF_CROPS.find((c) => c.id === id)!;
const rules = REF_ROTATION.map(({ source, ...r }) => ({ ...r, sourceTitle: SOURCES[source].title, sourceUrl: SOURCES[source].url }));
const ranges = REF_SOIL_RANGES.map(({ source, ...r }) => ({ ...r, sourceTitle: SOURCES[source].title, sourceUrl: SOURCES[source].url }));
const TODAY = "2026-11-23";

describe("Location-based season detection", () => {
  it("shows only the rice seasons of a Thanjavur farm", () => {
    const result = lookupSeasons(rowsOf("rice"), { state: "Tamil Nadu", district: "Thanjavur" });
    expect(result.seasons.map((s) => s.season)).toEqual([
      "Kuruvai",
      "Samba",
      "Late Samba / Thaladi / Pishanam",
      "Late Thaladi / Late Pishanam",
    ]);
    expect(result.level).toBe("district");
    expect(result.locked).toBe(false);
  });

  it("gives a different list for another district", () => {
    const result = lookupSeasons(rowsOf("rice"), { state: "Tamil Nadu", district: "Tiruvallur" });
    expect(result.seasons.map((s) => s.season)).toEqual(["Sornavari", "Late Samba / Thaladi / Pishanam", "Navarai"]);
  });

  it("matches district spellings and common names", () => {
    const a = lookupSeasons(rowsOf("rice"), { state: "tamil nadu", district: "Trichy" });
    const b = lookupSeasons(rowsOf("rice"), { state: "Tamil Nadu", district: "Tiruchirappalli" });
    expect(a.seasons.map((s) => s.season)).toContain("Kuruvai");
    expect(b.seasons.map((s) => s.season)).toEqual(a.seasons.map((s) => s.season));
  });

  it("locks the season when only one applies", () => {
    const result = lookupSeasons(rowsOf("cotton"), { state: "Tamil Nadu", district: "Krishnagiri" });
    expect(result.seasons.map((s) => s.season)).toEqual(["Winter irrigated"]);
    expect(result.locked).toBe(true);
  });

  it("honours excluded districts", () => {
    expect(lookupSeasons(rowsOf("ragi"), { state: "Tamil Nadu", district: "Nilgiris" }).seasons).toHaveLength(0);
    expect(lookupSeasons(rowsOf("ragi"), { state: "Tamil Nadu", district: "Salem" }).seasons).toHaveLength(4);
  });

  it("asks for the district when only state-wide rows can be matched", () => {
    const result = lookupSeasons(rowsOf("rice"), { state: "Tamil Nadu", district: "" });
    expect(result.seasons.map((s) => s.season)).toEqual(["Late Samba / Thaladi / Pishanam"]);
    expect(result.note).toMatch(/district/);
  });

  it("does not copy one state's calendar to another state", () => {
    const result = lookupSeasons(rowsOf("rice"), { state: "Punjab", district: "Ludhiana" });
    expect(result.seasons).toHaveLength(0);
    expect(result.level).toBe("none");
    expect(result.note).toMatch(/supervisor must verify/);
  });

  it("marks a national-only calendar as provisional", () => {
    const national: CalendarRow = { ...rowsOf("rice")[0], level: "national", state: null, districts: [], season: "Kharif" };
    const result = lookupSeasons([national], { state: "Punjab", district: "Ludhiana" });
    expect(result.level).toBe("national");
    expect(result.seasons[0].provisional).toBe(true);
  });
});

describe("Sowing date validation", () => {
  const kuruvai = [{ start: "06-01", end: "07-31" }];
  const navarai = [{ start: "12-01", end: "01-31" }];

  it("accepts a date inside the window", () => {
    expect(checkSowingDate("2027-06-15", kuruvai, TODAY).status).toBe("within");
  });

  it("reports days early or late", () => {
    const early = checkSowingDate("2027-05-22", kuruvai, TODAY);
    expect(early).toMatchObject({ status: "early", daysOff: 10 });
    const late = checkSowingDate("2027-08-05", kuruvai, TODAY);
    expect(late).toMatchObject({ status: "late", daysOff: 5 });
    expect(late.message).toMatch(/after the recommended window/);
  });

  it("handles windows that cross the new year", () => {
    expect(checkSowingDate("2027-01-20", navarai, TODAY)).toMatchObject({
      status: "within",
      window: { start: "2026-12-01", end: "2027-01-31" },
    });
    expect(checkSowingDate("2026-12-05", navarai, TODAY).status).toBe("within");
    expect(checkSowingDate("2027-02-03", navarai, TODAY)).toMatchObject({ status: "late", daysOff: 3 });
  });

  it("rejects past dates and dates more than a year ahead", () => {
    expect(validateSowingDate("2026-11-22", TODAY)).toMatch(/past/);
    expect(validateSowingDate("2027-11-24", TODAY)).toMatch(/one year/);
    expect(validateSowingDate("2027-02-30", TODAY)).toMatch(/valid/);
    expect(checkSowingDate("2026-01-01", kuruvai, TODAY).status).toBe("invalid");
  });

  it("is unknown when the region has no window", () => {
    expect(checkSowingDate("2027-06-15", [], TODAY).status).toBe("unknown");
  });

  it("changes with the selected season", () => {
    const options = lookupSeasons(rowsOf("rice"), { state: "Tamil Nadu", district: "Thanjavur" }).seasons;
    const windowsOf = (name: string) => options.find((o) => o.season === name)!.rows.map((r) => ({ start: r.sowStart, end: r.sowEnd }));
    expect(checkSowingDate("2027-08-10", windowsOf("Kuruvai"), TODAY).status).toBe("late");
    expect(checkSowingDate("2027-08-10", windowsOf("Samba"), TODAY).status).toBe("within");
  });
});

describe("Crop rotation", () => {
  const tomato = crop("tomato");

  it("warns when the same family was grown within three years", () => {
    const result = checkRotation(tomato, [{ cropName: "Brinjal", family: "Solanaceae", sowingDate: "2026-01-10", harvestDate: "2026-05-20", source: "plan" }], rules, "2027-01-10");
    expect(result.status).toBe("caution");
    expect(result.warnings[0]).toMatchObject({ code: "ROTATION_SAME_FAMILY", requiresReason: true });
    expect(result.warnings[0].source?.url).toContain("clemson");
  });

  it("is fine after a different family", () => {
    const result = checkRotation(tomato, [{ cropName: "Rice", family: "Poaceae", sowingDate: null, harvestDate: "2026-10-01", source: "plan" }], rules, "2027-01-10");
    expect(result.status).toBe("ok");
    expect(result.warnings).toHaveLength(0);
  });

  it("ignores a same-family crop older than the rotation gap", () => {
    const result = checkRotation(tomato, [{ cropName: "Potato", family: "Solanaceae", sowingDate: null, harvestDate: "2022-03-01", source: "legacy" }], rules, "2027-01-10");
    expect(result.status).toBe("ok");
  });

  it("is unknown without history and never blocks", () => {
    const result = checkRotation(tomato, [], rules, "2027-01-10");
    expect(result.status).toBe("unknown");
    expect(result.warnings.every((w) => !w.requiresReason)).toBe(true);
  });
});

describe("Soil nutrients", () => {
  it("says Soil Nutrient Status Unknown without a test", () => {
    const result = rateSoil(null, ranges);
    expect(result.status).toBe("unknown");
    expect(result.warnings[0].title).toBe("Soil Nutrient Status Unknown");
  });

  it("rates values against the reference ranges", () => {
    const result = rateSoil(
      { testedOn: "2026-06-01", ph: 8.7, organicCarbon: 0.6, nitrogen: 200, phosphorus: 30, potassium: 150, units: {} },
      ranges,
    );
    const rating = Object.fromEntries(result.ratings.map((r) => [r.parameter, r.rating]));
    expect(rating).toEqual({ ph: "Tending to become alkaline", organicCarbon: "Medium", nitrogen: "Low", phosphorus: "High", potassium: "Medium" });
    expect(result.warnings.map((w) => w.code)).toEqual(["SOIL_LOW_NITROGEN"]);
  });

  it("does not rate values reported in a different unit", () => {
    const result = rateSoil({ testedOn: "2026-06-01", ph: null, organicCarbon: null, nitrogen: 20, phosphorus: null, potassium: null, units: { nitrogen: "mg/kg" } }, ranges);
    expect(result.ratings[0]).toMatchObject({ rating: null });
    expect(result.warnings).toHaveLength(0);
  });
});

describe("Budget feasibility", () => {
  const cost = { cropId: "rice", state: "Tamil Nadu", costYear: "2023-24", perHectare: 100000, components: { seed: 10000, labour: 40000 }, sourceTitle: "Test source", sourceUrl: "https://example.test" };

  it("is unavailable without sourced cost data", () => {
    const result = checkBudget(50000, 2, "Acres", "Tamil Nadu", []);
    expect(result.status).toBe("unavailable");
    expect(result.estimate).toBeNull();
    expect(result.warnings[0].requiresReason).toBe(false);
  });

  it("scales by area and flags a shortfall", () => {
    const result = checkBudget(50000, 2, "Acres", "Tamil Nadu", [cost]);
    expect(result.estimate).toBe(Math.round(100000 * 2 * 0.404686));
    expect(result.status).toBe("shortfall");
    expect(result.warnings[0]).toMatchObject({ code: "BUDGET_SHORTFALL", requiresReason: true });
    expect(result.breakdown).toEqual([
      { component: "seed", amount: Math.round(10000 * 0.809372) },
      { component: "labour", amount: Math.round(40000 * 0.809372) },
    ]);
  });

  it("refuses to convert bigha", () => {
    expect(toHectares(1, "Bigha")).toBeNull();
    expect(checkBudget(1, 1, "Bigha", "Tamil Nadu", [cost]).status).toBe("unavailable");
  });
});

describe("Water", () => {
  it("warns about a drought-sensitive crop on a rainfed plot", () => {
    const result = checkWater(crop("rice"), "Rain-fed", "irrigated");
    expect(result.warnings.map((w) => w.code)).toEqual(["WATER_IRRIGATED_SEASON", "WATER_HIGH_SENSITIVITY"]);
  });
});

describe("Timeline generation", () => {
  const base = { durationText: null, irrigation: "Borewell", hasSoilTest: true, sameFamilyRotation: false, costComponents: [] };

  it("uses FAO growth stages for tomato", () => {
    const { activities, harvestEnd } = generateTimeline({ ...base, crop: crop("tomato"), sowingDate: "2027-01-01" });
    const ids = activities.map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(["land-prep", "sowing", "irrigation-mid", "fertilizer-top", "harvest", "post-harvest"]));
    expect(ids).not.toContain("soil-test");
    const mid = activities.find((a) => a.id === "irrigation-mid")!;
    expect(mid.start).toBe("2027-03-12"); // day 71 of the 135-day row (30 + 40)
    expect(harvestEnd).toBe("2027-05-16"); // sowing + 135 days
  });

  it("picks the FAO row closest to the regional duration", () => {
    const { harvestEnd } = generateTimeline({ ...base, crop: crop("cotton"), sowingDate: "2027-08-01", durationText: "150 - 160 days" });
    expect(harvestEnd).toBe("2028-01-28"); // 180-day row (closest to 155)
  });

  it("adds a soil test and drops irrigation on a rainfed plot", () => {
    const { activities } = generateTimeline({ ...base, irrigation: "Rain-fed", hasSoilTest: false, crop: crop("tomato"), sowingDate: "2027-01-01" });
    expect(activities[0].id).toBe("soil-test");
    expect(activities.find((a) => a.id === "irrigation-initial")!.title).toMatch(/Soil moisture/);
  });

  it("shows key dates only for crops without a stage split", () => {
    const { activities, harvestStart, harvestEnd } = generateTimeline({ ...base, crop: crop("rice"), sowingDate: "2027-06-15", durationText: "< 120 days" });
    expect(activities.map((a) => a.id)).toContain("crop-care");
    expect(harvestStart).toBe("2027-10-13");
    expect(harvestEnd).toBe("2027-10-13");
    expect(durationFromText("130 - 140 days")).toBe(135);
  });

  it("leaves the harvest to the supervisor when no duration is known", () => {
    const { activities } = generateTimeline({ ...base, crop: crop("turmeric"), sowingDate: "2027-05-01" });
    expect(activities.find((a) => a.id === "harvest")).toMatchObject({ start: null, end: null });
  });

  it("validates a supervisor's edited timeline", () => {
    expect(validateActivities([])).toHaveLength(1);
    expect(validateActivities([{ id: "a", title: "x", start: "2027-01-05", end: "2027-01-01" }])[0]).toMatch(/ends before/);
    expect(validateActivities([{ id: "a", title: "x", start: null, end: null }, { id: "a", title: "y", start: null, end: null }])[0]).toMatch(/repeats/);
    expect(validateActivities([{ id: "a", title: "x", start: "2027-01-01", end: "2027-01-02", estimatedCost: 10 }])).toEqual([]);
  });
});

describe("Plan status transitions", () => {
  it("follows the approval and revision loop", () => {
    expect(nextStatus("submit", "draft", "farmer")).toEqual({ to: "pending_supervisor" });
    expect(nextStatus("request_changes", "pending_supervisor", "supervisor")).toEqual({ to: "changes_requested" });
    expect(nextStatus("submit", "changes_requested", "farmer")).toEqual({ to: "pending_supervisor" });
    expect(nextStatus("approve", "pending_supervisor", "supervisor")).toEqual({ to: "pending_farmer" });
    expect(nextStatus("request_revision", "pending_farmer", "farmer")).toEqual({ to: "revision_requested" });
    expect(nextStatus("approve", "revision_requested", "supervisor")).toEqual({ to: "pending_farmer" });
    expect(nextStatus("accept", "pending_farmer", "farmer")).toEqual({ to: "active" });
    expect(nextStatus("complete", "active", "farmer")).toEqual({ to: "completed" });
  });

  it("refuses the wrong role or status", () => {
    expect(nextStatus("approve", "pending_supervisor", "farmer")).toHaveProperty("error");
    expect(nextStatus("accept", "pending_supervisor", "farmer")).toHaveProperty("error");
    expect(nextStatus("cancel", "completed", "farmer")).toHaveProperty("error");
    expect(Object.keys(TRANSITIONS)).toHaveLength(7);
  });
});

describe("Reference dataset", () => {
  it("cites a source for every calendar row and soil range", () => {
    for (const row of REF_CALENDARS) expect(SOURCES[row.source].url).toMatch(/^https:\/\//);
    for (const range of REF_SOIL_RANGES) expect(SOURCES[range.source].url).toMatch(/^https:\/\//);
  });

  it("has no national dates copied into states", () => {
    expect(REF_CALENDARS.every((r) => r.level !== "national")).toBe(true);
  });
});
