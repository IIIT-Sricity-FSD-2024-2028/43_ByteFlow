import { officialLevel } from "./alert-levels";
import { assessForecast } from "./forecast-risk";
import { compassDirection, containsPlace, pointInPolygon } from "./geo.util";
import { ForecastDay } from "./sources/forecast.client";
import { chooseLocation } from "./sources/geocoder";
import { cyclonesNear, parseCyclones } from "./sources/cyclone.feed";
import {
  currentAlerts,
  hazardTypeOf,
  parseCapAlert,
  parsePolygons,
} from "./sources/official-alerts.feed";

const day = (values: Partial<ForecastDay> = {}): ForecastDay => ({
  date: "2026-11-22", code: 1, maxTemp: 30, minTemp: 20, rainMm: 0, rainChance: 0, windGustKmh: 10,
  ...values,
});

describe("Farm weather hazards", () => {
  it.each([
    [{ rainMm: 35.4 }, undefined],
    [{ rainMm: 35.5 }, "low"],
    [{ rainMm: 64.4 }, "low"],
    [{ rainMm: 64.5 }, "medium"],
    [{ rainMm: 115.5 }, "medium"],
    [{ rainMm: 115.6 }, "high"],
    [{ windGustKmh: 39.9 }, undefined],
    [{ windGustKmh: 40 }, "low"],
    [{ windGustKmh: 50 }, "medium"],
    [{ windGustKmh: 62 }, "high"],
    [{ maxTemp: 37.9 }, undefined],
    [{ maxTemp: 38 }, "low"],
    [{ maxTemp: 40 }, "medium"],
    [{ maxTemp: 45 }, "high"],
    [{ minTemp: 7.1 }, undefined],
    [{ minTemp: 7 }, "low"],
    [{ minTemp: 4 }, "medium"],
    [{ minTemp: 2 }, "high"],
    [{ code: 82 }, undefined],
    [{ code: 95 }, "medium"],
    [{ code: 96 }, "high"],
    [{ code: 99 }, "high"],
    [{ rainMm: null, maxTemp: null, minTemp: null, windGustKmh: null }, undefined],
  ])("rates %j as %s", (values, level) => {
    expect(assessForecast([day(values as any)])[0]?.level).toBe(level);
  });

  it.each([
    ["Extreme", "high"], ["Severe", "high"], ["Moderate", "medium"],
    ["Minor", "low"], ["Unknown", "medium"], [undefined, "medium"],
  ])("files an official %s alert as %s", (severity, level) => {
    expect(officialLevel(severity)).toBe(level);
  });

  it.each([
    [499, "high"], [501, "medium"], [799, "medium"],
    [801, "low"], [999, "low"], [1001, undefined],
  ])("rates a cyclone %i km away as %s", (km, level) => {
    // One degree of latitude on a 6371 km sphere.
    const latitude = km / ((6371 * Math.PI) / 180);
    const cyclone = { id: "1", name: "X", details: "", lastAdvisory: 0, latitude, longitude: 80 };
    expect(cyclonesNear([cyclone], { latitude: 0, longitude: 80 }, 1)[0]?.level).toBe(level);
  });

  it("keeps only the worst day of each hazard", () => {
    const found = assessForecast([day({ rainMm: 70 }), day({ date: "2026-11-23", rainMm: 210 })]);
    expect(found).toHaveLength(1);
    expect(found[0].id).toBe("forecast:heavy_rain:2026-11-23");
  });

  const storm = parseCyclones({
    features: [{
      geometry: { coordinates: [84.7, 17.2] },
      properties: {
        eventtype: "TC", eventid: 1, iscurrent: "true", name: "Tropical Cyclone TEST",
        todate: "2026-11-19T18:00:00",
      },
    }],
  });
  const advisory = Date.parse("2026-11-19T19:00:00Z");

  it("flags a cyclone near the farm, not one far from it", () => {
    expect(cyclonesNear(storm, { latitude: 18.3, longitude: 83.9 }, advisory)[0].level).toBe("high");
    expect(cyclonesNear(storm, { latitude: 28.61, longitude: 77.21 }, advisory)).toHaveLength(0);
  });

  it("ignores a cyclone whose advisory is old, even if still marked current", () => {
    const later = Date.parse("2026-11-22T10:00:00Z");
    expect(cyclonesNear(storm, { latitude: 18.3, longitude: 83.9 }, later)).toHaveLength(0);
  });

  const cap = (id: string, extra = "", expires = "2026-11-22T12:00:00+05:30") => `
    <cap:alert><cap:sender>AP-SDMA</cap:sender><cap:status>Actual</cap:status><cap:msgType>Alert</cap:msgType>${extra}
    <cap:info><cap:language>te</cap:language><cap:event>X</cap:event></cap:info>
    <cap:info><cap:language>en-IN</cap:language><cap:event>Cyclone &amp; rain</cap:event>
    <cap:severity>Severe</cap:severity><cap:expires>${expires}</cap:expires><cap:headline>Warning ${id}</cap:headline>
    <cap:area><cap:areaDesc>Srikakulam districts of Andhra Pradesh</cap:areaDesc></cap:area></cap:info></cap:alert>`;
  const now = Date.parse("2026-11-22T04:00:00Z");

  it("reads the English part of a CAP alert", () => {
    expect(parseCapAlert("1", cap("1"))).toMatchObject({ event: "Cyclone & rain", level: "high", active: true });
  });

  it("drops expired and superseded alerts", () => {
    const alerts = [
      parseCapAlert("1", cap("1")),
      parseCapAlert("2", cap("2", "<cap:references>AP,IN-1_3,2026-11-22T01:00:00+05:30</cap:references>")),
      parseCapAlert("3", cap("3", "", "2026-11-21T12:00:00+05:30")),
    ];
    expect(currentAlerts(alerts, now).map((alert) => alert.id)).toEqual(["2"]);
  });

  it("matches a farm against the alert shape", () => {
    const [ring] = parsePolygons("<alert><polygon>18,83 18,85 19,85 19,83 18,83</polygon></alert>");
    expect(pointInPolygon({ latitude: 18.3, longitude: 83.9 }, ring)).toBe(true);
    expect(pointInPolygon({ latitude: 28.6, longitude: 77.2 }, ring)).toBe(false);
  });

  it("classifies alerts and compares whole place names", () => {
    expect(hazardTypeOf("Thunderstorm with Lightning")).toBe("thunderstorm");
    expect(hazardTypeOf("Very Heavy Rain")).toBe("heavy_rain");
    expect(containsPlace("Puri district", "Puri")).toBe(true);
    expect(containsPlace("Jaipuri", "Puri")).toBe(false);
    expect(compassDirection({ latitude: 10, longitude: 80 }, { latitude: 10, longitude: 81 })).toBe("east");
  });

  it("never places a farm in a same-named village of another state", () => {
    const ap = { name: "Tada", admin1: "Andhra Pradesh", admin2: "Tirupati", latitude: 13.58, longitude: 80.03 };
    const mh = { name: "Tada", admin1: "Maharashtra", admin2: "Jalgaon", latitude: 20.8, longitude: 75.37 };
    const address = { villageTown: "Tada", district: "Tirupati", state: "Andhra Pradesh" };
    expect(chooseLocation(address, [mh, ap], [])?.latitude).toBe(13.58);
    expect(chooseLocation(address, [mh], [])).toBeNull();
  });
});
