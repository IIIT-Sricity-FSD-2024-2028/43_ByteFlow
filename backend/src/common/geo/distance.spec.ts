import {
  DEFAULT_NEARBY_RADIUS_KM,
  MAX_NEARBY_RADIUS_KM,
  boundingBox,
  clampRadius,
  configuredRadiusKm,
  haversineKm,
  isValidCoordinates,
  isValidLatitude,
  isValidLongitude,
  longitudeInBox,
  roundKm,
  withinRadius,
} from "./distance";

/** Kurnool, Andhra Pradesh — the reference farm used throughout. */
const FARM = { latitude: 15.8281, longitude: 78.0373 };

/**
 * Returns a point `km` away from `origin` along `bearingDegrees`.
 * 0 = north, 90 = east, 180 = south, 270 = west.
 */
function offsetKm(
  origin: { latitude: number; longitude: number },
  km: number,
  bearingDegrees: number,
): { latitude: number; longitude: number } {
  const R = 6371.0088;
  const bearing = (bearingDegrees * Math.PI) / 180;
  const lat1 = (origin.latitude * Math.PI) / 180;
  const lon1 = (origin.longitude * Math.PI) / 180;
  const delta = km / R;

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(delta) +
      Math.cos(lat1) * Math.sin(delta) * Math.cos(bearing),
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(bearing) * Math.sin(delta) * Math.cos(lat1),
      Math.cos(delta) - Math.sin(lat1) * Math.sin(lat2),
    );
  return {
    latitude: (lat2 * 180) / Math.PI,
    longitude: (lon2 * 180) / Math.PI,
  };
}

describe("haversineKm", () => {
  it("returns 0 for the same point", () => {
    expect(haversineKm(FARM, FARM)).toBeCloseTo(0, 9);
  });

  it("measures a known north-south separation", () => {
    // 1 degree of latitude is ~111.19 km at the equator.
    const north = { latitude: FARM.latitude + 1, longitude: FARM.longitude };
    expect(haversineKm(FARM, north)).toBeGreaterThan(110);
    expect(haversineKm(FARM, north)).toBeLessThan(112.5);
  });

  it("is symmetric", () => {
    const other = { latitude: 15.9, longitude: 78.1 };
    expect(haversineKm(FARM, other)).toBeCloseTo(haversineKm(other, FARM), 9);
  });

  it("handles the antimeridian without a spurious wrap-around", () => {
    const west = { latitude: 0, longitude: 179.9 };
    const east = { latitude: 0, longitude: -179.9 };
    // 0.2 degrees of longitude at the equator ~22 km, not ~40,000 km.
    expect(haversineKm(west, east)).toBeLessThan(25);
  });

  it("separates distant Indian cities by the right order of magnitude", () => {
    const delhi = { latitude: 28.6139, longitude: 77.209 };
    const chennai = { latitude: 13.0827, longitude: 80.2707 };
    const km = haversineKm(delhi, chennai);
    expect(km).toBeGreaterThan(1700);
    expect(km).toBeLessThan(1800);
  });
});

describe("the 15 km boundary", () => {
  const cases: Array<[string, number]> = [
    ["1 km", 1],
    ["5 km", 5],
    ["12.1 km", 12.1],
    ["14.9 km", 14.9],
    ["exactly 15 km", 15],
  ];

  it.each(cases)("includes a supervisor %s away", (_label, km) => {
    const point = offsetKm(FARM, km, 45);
    const { eligible, distanceKm } = withinRadius(FARM, point, MAX_NEARBY_RADIUS_KM);
    expect(distanceKm).toBeCloseTo(km, 0);
    expect(eligible).toBe(true);
  });

  const excluded: Array<[string, number]> = [
    ["15.1 km", 15.1],
    ["20 km", 20],
    ["100 km", 100],
  ];

  it.each(excluded)("excludes a supervisor %s away", (_label, km) => {
    const point = offsetKm(FARM, km, 45);
    const { eligible, distanceKm } = withinRadius(FARM, point, MAX_NEARBY_RADIUS_KM);
    expect(distanceKm).toBeCloseTo(km, 0);
    expect(eligible).toBe(false);
  });

  it("applies the same rule in every direction", () => {
    // Eight compass bearings: the radius is a circle, not a north/south band.
    for (const bearing of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const inside = offsetKm(FARM, 14.5, bearing);
      const outside = offsetKm(FARM, 15.5, bearing);
      expect(withinRadius(FARM, inside, 15).eligible).toBe(true);
      expect(withinRadius(FARM, outside, 15).eligible).toBe(false);
    }
  });

  it("excludes a supervisor in another state", () => {
    const delhi = { latitude: 28.6139, longitude: 77.209 };
    const { eligible, distanceKm } = withinRadius(FARM, delhi, 15);
    expect(eligible).toBe(false);
    expect(distanceKm).toBeGreaterThan(1000);
  });

  it("excludes a neighbour just across a state boundary but beyond 15 km", () => {
    // ~40 km away in a straight line — a different district, well outside.
    const other = offsetKm(FARM, 40, 70);
    expect(withinRadius(FARM, other, 15).eligible).toBe(false);
  });

  it("orders candidates nearest first", () => {
    const points = [12.1, 2.4, 6.8, 14.9, 1.0].map((km) => ({
      km,
      point: offsetKm(FARM, km, 100),
    }));
    const sorted = points
      .map((p) => ({ km: p.km, distance: haversineKm(FARM, p.point) }))
      .sort((a, b) => a.distance - b.distance);
    expect(sorted.map((s) => s.km)).toEqual([1.0, 2.4, 6.8, 12.1, 14.9]);
  });
});

describe("clampRadius", () => {
  it("caps a client-supplied radius at 15 km", () => {
    expect(clampRadius(100)).toBe(15);
    expect(clampRadius("500")).toBe(15);
    expect(clampRadius(15.0001)).toBe(15);
  });

  it("accepts a smaller radius", () => {
    expect(clampRadius(5)).toBe(5);
    expect(clampRadius("2.5")).toBe(2.5);
  });

  it("falls back to the maximum for junk input", () => {
    expect(clampRadius(undefined)).toBe(15);
    expect(clampRadius(null)).toBe(15);
    expect(clampRadius("abc")).toBe(15);
    expect(clampRadius(-4)).toBe(15);
    expect(clampRadius(0)).toBe(15);
  });
});

describe("coordinate validation", () => {
  it("accepts the extremes of the valid range", () => {
    expect(isValidLatitude(-90)).toBe(true);
    expect(isValidLatitude(90)).toBe(true);
    expect(isValidLongitude(-180)).toBe(true);
    expect(isValidLongitude(180)).toBe(true);
  });

  it("rejects out-of-range and non-numeric values", () => {
    expect(isValidLatitude(90.0001)).toBe(false);
    expect(isValidLatitude(-91)).toBe(false);
    expect(isValidLongitude(181)).toBe(false);
    expect(isValidLongitude("abc")).toBe(false);
    expect(isValidLatitude(NaN)).toBe(false);
    expect(isValidLongitude(Infinity)).toBe(false);
    expect(isValidCoordinates(null, 78)).toBe(false);
    expect(isValidCoordinates(15, undefined)).toBe(false);
  });
});

describe("boundingBox", () => {
  it("contains every point inside the radius", () => {
    const box = boundingBox(FARM, MAX_NEARBY_RADIUS_KM);
    for (const bearing of [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]) {
      const point = offsetKm(FARM, MAX_NEARBY_RADIUS_KM, bearing);
      expect(point.latitude).toBeGreaterThanOrEqual(box.minLatitude);
      expect(point.latitude).toBeLessThanOrEqual(box.maxLatitude);
      expect(longitudeInBox(point.longitude, box)).toBe(true);
    }
  });

  it("widens the longitude span near the poles", () => {
    const equator = boundingBox({ latitude: 0, longitude: 0 }, 15);
    const arctic = boundingBox({ latitude: 80, longitude: 0 }, 15);
    const equatorSpan = equator.maxLongitude - equator.minLongitude;
    const arcticSpan = arctic.maxLongitude - arctic.minLongitude;
    expect(arcticSpan).toBeGreaterThan(equatorSpan);
  });

  it("clamps latitude at the poles instead of exceeding it", () => {
    const box = boundingBox({ latitude: 89.9, longitude: 10 }, 15);
    expect(box.maxLatitude).toBeLessThanOrEqual(90);
    expect(box.minLatitude).toBeGreaterThanOrEqual(-90);
  });
});

describe("roundKm", () => {
  it("rounds to one decimal place for display", () => {
    expect(roundKm(2.44)).toBe(2.4);
    expect(roundKm(2.45)).toBe(2.5);
    expect(roundKm(14.96)).toBe(15);
  });
});

describe("configurable discovery radius", () => {
  const KEY = "SUPERVISOR_DISCOVERY_RADIUS_KM";
  const original = process.env[KEY];

  afterEach(() => {
    if (original === undefined) delete process.env[KEY];
    else process.env[KEY] = original;
  });

  it("defaults to 15 km when no override is configured", () => {
    delete process.env[KEY];
    expect(DEFAULT_NEARBY_RADIUS_KM).toBe(15);
    expect(configuredRadiusKm()).toBe(15);
    expect(clampRadius(100)).toBe(15);
  });

  it("honours a 10 km override without changing discovery logic", () => {
    process.env[KEY] = "10";
    expect(configuredRadiusKm()).toBe(10);
    expect(clampRadius(100)).toBe(10);
    expect(clampRadius(5)).toBe(5);
    expect(clampRadius("junk")).toBe(10);
  });

  it("caps absurd overrides instead of exposing a nationwide search", () => {
    process.env[KEY] = "500";
    expect(configuredRadiusKm()).toBe(100);
  });

  it("includes exactly-at and just-inside points, excludes just outside, for 15 km", () => {
    process.env[KEY] = "15";
    for (const bearing of [0, 90, 180, 270]) {
      const inside = offsetKm(FARM, 14.9, bearing);
      const exact = offsetKm(FARM, 15.0, bearing);
      const outside = offsetKm(FARM, 15.1, bearing);
      expect(withinRadius(FARM, inside, 15).eligible).toBe(true);
      expect(withinRadius(FARM, exact, 15).eligible).toBe(true);
      expect(withinRadius(FARM, outside, 15).eligible).toBe(false);
    }
  });

  it("applies the same boundary rule when the configured radius is 10 km", () => {
    process.env[KEY] = "10";
    const radius = configuredRadiusKm();
    for (const bearing of [45, 135, 225, 315]) {
      const inside = offsetKm(FARM, 9.9, bearing);
      const exact = offsetKm(FARM, 10.0, bearing);
      const outside = offsetKm(FARM, 10.1, bearing);
      expect(withinRadius(FARM, inside, radius).eligible).toBe(true);
      expect(withinRadius(FARM, exact, radius).eligible).toBe(true);
      expect(withinRadius(FARM, outside, radius).eligible).toBe(false);
    }
  });
});
