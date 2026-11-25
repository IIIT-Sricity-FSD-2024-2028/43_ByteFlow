import { CROP_CALENDAR_CSV, REF_CALENDARS, REF_CROPS, REF_ROTATION, REF_SOIL_RANGES, SOURCES } from "../reference/reference-data";
import { formatWindow } from "./dates";
import { checkBudget, checkRotation, checkWater, rateSoil, toHectares } from "./checks";
import { CalendarRow, lookupSeasons } from "./season";
import { checkSowingDate, seasonForDate, validateSowingDate } from "./sowing";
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

const seasonsOf = (cropId: string) =>
  lookupSeasons(rowsOf(cropId), { state: "Punjab", district: "Ludhiana" }).seasons.map((o) => ({
    season: o.season,
    windows: o.rows.map((r) => ({ start: r.sowStart, end: r.sowEnd })),
  }));

describe("Crop calendar (the 50-crop CSV)", () => {
  it("loads every crop and every row of the CSV", () => {
    const lines = CROP_CALENDAR_CSV.trim().split("\n").length - 1;
    expect(REF_CROPS).toHaveLength(50);
    expect(REF_CALENDARS).toHaveLength(lines);
    expect(new Set(REF_CALENDARS.map((r) => r.cropId)).size).toBe(50);
  });

  it("turns months into whole-month windows", () => {
    const wheat = rowsOf("wheat");
    expect(wheat).toHaveLength(1);
    expect(wheat[0]).toMatchObject({ season: "Rabi", sowStart: "10-01", sowEnd: "12-31", provisional: false });
    expect(rowsOf("sugarcane").find((r) => r.season === "Suru")).toMatchObject({ sowStart: "01-01", sowEnd: "02-29" });
    expect(formatWindow("10-01", "12-31")).toBe("October – December");
  });

  it("applies the same calendar in every state", () => {
    const punjab = lookupSeasons(rowsOf("rice"), { state: "Punjab", district: "Ludhiana" });
    const tn = lookupSeasons(rowsOf("rice"), { state: "Tamil Nadu", district: "Thanjavur" });
    expect(punjab.seasons.map((s) => s.season)).toEqual(["Zaid", "Kharif", "Rabi"]);
    expect(tn.seasons.map((s) => s.season)).toEqual(punjab.seasons.map((s) => s.season));
    expect(punjab.seasons.every((s) => !s.provisional)).toBe(true);
    expect(punjab.note).toBeNull();
  });

  it("still marks provisional rows for supervisor verification", () => {
    const provisional: CalendarRow = { ...rowsOf("rice")[0], provisional: true };
    const result = lookupSeasons([provisional], { state: "Punjab" });
    expect(result.seasons[0].provisional).toBe(true);
    expect(result.note).toMatch(/provisional/);
  });
});

describe("Season from the sowing date", () => {
  it("works out Rabi for wheat sown in November", () => {
    const pick = seasonForDate("2026-11-25", seasonsOf("wheat"), null, TODAY);
    expect(pick).toMatchObject({ season: "Rabi", matching: ["Rabi"], check: { status: "within" } });
  });

  it("warns when wheat is sown in January or February", () => {
    const jan = seasonForDate("2027-01-20", seasonsOf("wheat"), null, TODAY);
    expect(jan).toMatchObject({ season: "Rabi", matching: [], check: { status: "late", daysOff: 20 } });
    expect(jan.check.message).toMatch(/outside every sowing window/);
    const feb = seasonForDate("2027-02-15", seasonsOf("wheat"), null, TODAY);
    expect(feb.check.status).toBe("late");
    expect(feb.check.daysOff).toBe(46);
  });

  it("picks the season from the date for crops with several seasons", () => {
    expect(seasonForDate("2027-06-20", seasonsOf("rice"), null, TODAY).season).toBe("Kharif");
    expect(seasonForDate("2026-12-10", seasonsOf("rice"), null, TODAY).season).toBe("Rabi");
    expect(seasonForDate("2027-03-10", seasonsOf("rice"), null, TODAY).season).toBe("Zaid");
  });

  it("reports the nearest window when the date fits no season", () => {
    const pick = seasonForDate("2027-09-10", seasonsOf("rice"), null, TODAY);
    expect(pick.season).toBe("Kharif");
    expect(pick.check).toMatchObject({ status: "late", daysOff: 41 });
  });

  it("lets the farmer choose only where two windows overlap", () => {
    const both = seasonForDate("2027-02-10", seasonsOf("sugarcane"), null, TODAY);
    expect(both.matching.sort()).toEqual(["Spring", "Suru"]);
    expect(seasonForDate("2027-02-10", seasonsOf("sugarcane"), "Spring", TODAY).season).toBe("Spring");
    // A preferred season that does not contain the date is ignored.
    expect(seasonForDate("2027-07-10", seasonsOf("sugarcane"), "Spring", TODAY).season).toBe("Adsali");
  });

  it("handles the end of February in leap and other years", () => {
    expect(seasonForDate("2027-02-28", seasonsOf("sugarcane"), "Suru", TODAY).season).toBe("Suru");
    expect(seasonForDate("2027-03-01", seasonsOf("sugarcane"), null, TODAY).season).toBe("Spring");
    expect(seasonForDate("2027-03-05", seasonsOf("watermelon"), null, TODAY).check.status).toBe("within");
  });

  it("rejects past dates", () => {
    expect(seasonForDate("2026-01-01", seasonsOf("wheat"), null, TODAY).check.status).toBe("invalid");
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

  it("changes with the season", () => {
    const windowsOf = (name: string) => seasonsOf("rice").find((o) => o.season === name)!.windows;
    expect(checkSowingDate("2027-08-10", windowsOf("Kharif"), TODAY).status).toBe("late");
    expect(checkSowingDate("2026-12-10", windowsOf("Rabi"), TODAY).status).toBe("within");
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
    expect(mid.start).toBe("2027-05-16"); // pushed after the previous task ends
    expect(activities.find((a) => a.id === "land-prep")?.basis).toBe("");
    expect(mid.basis).not.toBe("");
    expect(harvestEnd).toBe("2027-05-19"); // pushed after the last task ends
  });

  it("starts every task after the previous task ends, with sowing on the planned date", () => {
    for (const id of ["tomato", "cotton", "bitter-gourd"]) {
      const { activities } = generateTimeline({ ...base, crop: crop(id), sowingDate: "2027-01-02" });
      expect(activities.find((a) => a.id === "sowing")).toMatchObject({ start: "2027-01-02" });
      for (let i = 1; i < activities.length; i++) {
        const previous = activities[i - 1];
        const current = activities[i];
        if (!current.start) continue;
        expect(previous.end).toBeTruthy();
        expect(current.start > previous.end!).toBe(true);
      }
    }
  });

  it("picks the FAO row closest to the regional duration", () => {
    const { harvestEnd } = generateTimeline({ ...base, crop: crop("cotton"), sowingDate: "2027-08-01", durationText: "150 - 160 days" });
    expect(harvestEnd).toBe("2028-01-31"); // 180-day row (closest to 155), pushed after the previous task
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
    expect(
      validateActivities([
        { id: "a", title: "First task", start: "2027-01-01", end: "2027-01-10" },
        { id: "b", title: "Second task", start: "2027-01-10", end: "2027-01-12" },
      ])[0],
    ).toMatch(/starts on 2027-01-10, before Activity 1 \("First task"\) ends on 2027-01-10/);
    expect(
      validateActivities([
        { id: "a", title: "First task", start: "2027-01-01", end: "2027-01-10" },
        { id: "b", title: "Second task", start: "2027-01-11", end: "2027-01-12" },
      ]),
    ).toEqual([]);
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
    expect(Object.keys(TRANSITIONS)).toHaveLength(12);
  });
});

describe("Reference dataset", () => {
  it("names the source of every calendar row and soil range", () => {
    for (const row of REF_CALENDARS) expect(SOURCES[row.source].title).toMatch(/crop sowing calendar/);
    for (const range of REF_SOIL_RANGES) expect(SOURCES[range.source].url).toMatch(/^https:\/\//);
  });
});
