import { Injectable } from "@nestjs/common";
import { haversineMeters } from "../../attendance/location.util";
import { ALERT_RULES, levelAtOrBelow } from "../alert-levels";
import { GeoPoint, Hazard } from "../farm-weather.types";
import { compassDirection } from "../geo.util";
import { getJson } from "./http.util";

const EVENTS_URL =
  "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC&alertlevel=Green;Orange;Red";
const FRESH_MS = 15 * 60_000;
const USABLE_MS = 3 * 60 * 60_000;
// GDACS leaves "iscurrent" set for days after the last advisory.
const ADVISORY_MAX_AGE_MS = 36 * 60 * 60_000;

export interface Cyclone extends GeoPoint {
  id: string;
  name: string;
  details: string;
  lastAdvisory: number;
  url?: string;
}

export function parseCyclones(payload: any): Cyclone[] {
  return (payload?.features ?? [])
    .filter((f: any) => f.properties?.eventtype === "TC" && String(f.properties.iscurrent) === "true")
    .map((f: any) => ({
      id: String(f.properties.eventid),
      name: f.properties.name,
      details: f.properties.severitydata?.severitytext ?? "",
      // GDACS times are UTC without a zone suffix.
      lastAdvisory: Date.parse(`${f.properties.todate}Z`),
      longitude: f.geometry.coordinates[0],
      latitude: f.geometry.coordinates[1],
      url: f.properties.url?.report,
    }));
}

export function cyclonesNear(cyclones: Cyclone[], farm: GeoPoint, now = Date.now()): Hazard[] {
  return cyclones.flatMap((storm): Hazard[] => {
    if (!(now - storm.lastAdvisory <= ADVISORY_MAX_AGE_MS)) return [];
    const km = Math.round(haversineMeters(farm, storm) / 1000);
    const level = levelAtOrBelow(km, ALERT_RULES.cycloneKm);
    if (!level) return [];
    return [
      {
        id: `cyclone:${storm.id}`,
        type: "cyclone",
        level,
        title: `${storm.name}: ${km} km from the farm`,
        description:
          `Last reported centre is ${km} km ${compassDirection(farm, storm)} of the farm` +
          `${storm.details ? `. ${storm.details}` : ""}. Follow IMD bulletins for the expected track.`,
        source: "GDACS cyclone tracker",
        validUntil: new Date(storm.lastAdvisory + ADVISORY_MAX_AGE_MS).toISOString(),
        url: storm.url,
      },
    ];
  });
}

@Injectable()
export class CycloneFeed {
  private cache?: { at: number; value: Cyclone[] };
  private loading?: Promise<Cyclone[] | null>;

  async near(farm: GeoPoint): Promise<{ ok: boolean; hazards: Hazard[] }> {
    const cyclones = await this.load();
    return { ok: !!cyclones, hazards: cyclones ? cyclonesNear(cyclones, farm) : [] };
  }

  private load(): Promise<Cyclone[] | null> {
    if (this.cache && Date.now() - this.cache.at < FRESH_MS) return Promise.resolve(this.cache.value);
    this.loading ??= getJson(EVENTS_URL)
      .then((payload) => {
        this.cache = { at: Date.now(), value: parseCyclones(payload) };
        return this.cache.value;
      })
      .catch(() => (this.cache && Date.now() - this.cache.at < USABLE_MS ? this.cache.value : null))
      .finally(() => (this.loading = undefined));
    return this.loading;
  }
}
