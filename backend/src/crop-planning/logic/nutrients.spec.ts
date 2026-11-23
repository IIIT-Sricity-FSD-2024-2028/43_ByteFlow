import { REF_CROPS, REF_SOIL_RANGES, SOURCES } from "../reference/reference-data";
import { parseSoilGrids } from "../soil/soilgrids.client";
import { rateSoil } from "./checks";
import { checkNutrientDrain, rateSoilEstimate } from "./nutrients";
import { nextOccurrence } from "./sowing";

const ranges = REF_SOIL_RANGES.map(({ source, ...r }) => ({ ...r, sourceTitle: SOURCES[source].title, sourceUrl: SOURCES[source].url }));
const crop = (id: string) => REF_CROPS.find((c) => c.id === id)!;
const estimate = (organicCarbon: number | null, ph = 7.9) => ({
  ph, organicCarbon, totalNitrogen: 0.9, latitude: 30.7, longitude: 75.6, precision: "village", fetchedAt: "2026-11-23",
});

describe("SoilGrids response", () => {
  it("converts SoilGrids units to pH, % organic carbon and g/kg nitrogen (0–15 cm)", () => {
    const layer = (name: string, a: number | null, b: number | null) => ({
      name,
      depths: [{ label: "0-5cm", values: { mean: a } }, { label: "5-15cm", values: { mean: b } }],
    });
    const body = { properties: { layers: [layer("phh2o", 79, 79), layer("soc", 125, 80), layer("nitrogen", 120, 90)] } };
    // soc: (125*5 + 80*10)/15 = 95 dg/kg = 9.5 g/kg = 0.95 %
    expect(parseSoilGrids(body)).toEqual({ ph: 7.9, organicCarbon: 0.95, totalNitrogen: 1 });
    expect(parseSoilGrids({ properties: { layers: [layer("soc", null, null)] } })).toEqual({ ph: null, organicCarbon: null, totalNitrogen: null });
  });
});

describe("Next sowing window", () => {
  const rabi = [{ start: "10-01", end: "12-31" }];
  it("starts today when the window is open, else on the day it opens", () => {
    expect(nextOccurrence("2026-11-23", rabi)).toEqual({ start: "2026-11-23", end: "2026-12-31" });
    expect(nextOccurrence("2027-01-10", rabi)).toEqual({ start: "2027-10-01", end: "2027-12-31" });
  });
  it("handles windows across the new year and the end of February", () => {
    expect(nextOccurrence("2026-12-20", [{ start: "12-01", end: "01-31" }])).toEqual({ start: "2026-12-20", end: "2027-01-31" });
    expect(nextOccurrence("2027-01-05", [{ start: "01-01", end: "02-29" }])).toEqual({ start: "2027-01-05", end: "2027-02-28" });
  });
});

describe("Crops that use up soil nutrients", () => {
  const lowSoil = rateSoilEstimate(estimate(0.35), ranges, SOURCES.soilgrids);

  it("rates a location estimate with the TNAU limits and says it is an estimate", () => {
    expect(lowSoil.source).toBe("location");
    expect(lowSoil.ratings.find((r) => r.parameter === "organicCarbon")?.rating).toBe("Low");
    expect(lowSoil.warnings.map((w) => w.code)).toEqual(expect.arrayContaining(["SOIL_LOW_ORGANICCARBON", "SOIL_FROM_LOCATION"]));
    expect(lowSoil.warnings.find((w) => w.code === "SOIL_LOW_ORGANICCARBON")!.message).toMatch(/estimate for your farm's location/);
  });

  it("warns when a non-legume is planned on soil low in organic carbon", () => {
    const check = checkNutrientDrain(crop("maize"), lowSoil, SOURCES.tnauCropSelect);
    expect(check.status).toBe("drain");
    expect(check.warnings[0]).toMatchObject({ code: "SOIL_NUTRIENT_DRAIN", requiresReason: true });
    expect(check.warnings[0].message).toMatch(/not a legume/);
    expect(check.warnings[0].source?.url).toMatch(/tnau/);
  });

  it("does not warn for a legume, or when the soil is not low", () => {
    expect(checkNutrientDrain(crop("green-gram"), lowSoil, SOURCES.tnauCropSelect).status).toBe("ok");
    const goodSoil = rateSoilEstimate(estimate(0.95), ranges, SOURCES.soilgrids);
    expect(checkNutrientDrain(crop("maize"), goodSoil, SOURCES.tnauCropSelect).status).toBe("ok");
  });

  it("uses available nitrogen from a soil test", () => {
    const test = rateSoil({ testedOn: "2026-10-01", ph: 7, organicCarbon: 0.8, nitrogen: 180, phosphorus: null, potassium: null, units: {} }, ranges);
    const check = checkNutrientDrain(crop("wheat"), { ...test, source: "test", estimate: null }, SOURCES.tnauCropSelect);
    expect(check.status).toBe("drain");
    expect(check.low).toEqual(["available nitrogen (n)"]);
    expect(check.warnings[0].message).toMatch(/from your soil test of 2026-10-01/);
  });

  it("cannot judge without soil data", () => {
    const unknown = { ...rateSoil(null, ranges), source: null, estimate: null } as const;
    expect(checkNutrientDrain(crop("maize"), unknown as any, SOURCES.tnauCropSelect).status).toBe("unknown");
  });

  it("marks only the 12 legumes of the crop list as nitrogen-fixing", () => {
    expect(REF_CROPS.filter((c) => c.nitrogenFixing).map((c) => c.id).sort()).toEqual(
      ["black-gram", "chickpea", "cowpea", "dry-bean", "green-gram", "groundnut", "horse-gram", "lentil", "moth-bean", "pea", "pigeon-pea", "soybean"],
    );
  });
});
