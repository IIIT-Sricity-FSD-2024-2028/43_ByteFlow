import { Injectable } from "@nestjs/common";
import { officialLevel } from "./alert-levels";
import { GeoPoint, Hazard, HazardLevel, HazardType } from "./farm-weather.types";
import { containsPlace, pointInPolygon } from "./geo.util";
export interface FarmAddress { villageTown?: string; district?: string; state?: string }
import { getText } from "./http.util";

/** NDMA SACHET: the CAP feed for IMD, CWC and state disaster authorities. */
const BASE_URL = process.env.WEATHER_ALERTS_URL || "https://sachet.ndma.gov.in/cap_public_website";
const FRESH_MS = 10 * 60_000;
const USABLE_MS = 60 * 60_000;
const PARALLEL_DOWNLOADS = 8;

export interface OfficialAlert {
  id: string;
  event: string;
  headline: string;
  area: string;
  sender: string;
  level: HazardLevel;
  expires: number;
  active: boolean;
  replaces: string[];
}

type Ring = Array<[number, number]>;

function decodeXml(value: string): string {
  const named: Record<string, string> = { lt: "<", gt: ">", quot: '"', apos: "'" };
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(lt|gt|quot|apos);/g, (_, name) => named[name])
    .replace(/&amp;/g, "&")
    .trim();
}

function tags(xml: string, name: string): string[] {
  const pattern = new RegExp(`<(?:cap:)?${name}>([\\s\\S]*?)</(?:cap:)?${name}>`, "g");
  return [...xml.matchAll(pattern)].map((match) => decodeXml(match[1]));
}

export function parseCapAlert(id: string, xml: string): OfficialAlert {
  const infos = tags(xml, "info");
  const info = infos.find((item) => /^en/i.test(tags(item, "language")[0] ?? "")) ?? infos[0] ?? "";
  return {
    id,
    event: tags(info, "event")[0] || "Official alert",
    headline: tags(info, "headline")[0] || tags(info, "description")[0] || "",
    area: tags(info, "areaDesc").join("; "),
    sender: tags(xml, "sender")[0] || "NDMA",
    level: officialLevel(tags(info, "severity")[0]),
    expires: Date.parse(tags(info, "expires")[0] ?? ""),
    active: tags(xml, "status")[0] === "Actual" && tags(xml, "msgType")[0] !== "Cancel",
    replaces: [...(tags(xml, "references")[0] ?? "").matchAll(/IN-(\d+)/g)]
      .map((match) => match[1])
      .filter((ref) => ref !== id),
  };
}

export function parsePolygons(xml: string): Ring[] {
  return tags(xml, "polygon").map((ring) =>
    ring
      .split(/\s+/)
      .map((pair) => pair.split(",").map(Number) as [number, number])
      .filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon)),
  );
}

export function currentAlerts(alerts: OfficialAlert[], now = Date.now()): OfficialAlert[] {
  const replaced = new Set(alerts.flatMap((alert) => alert.replaces));
  return alerts.filter((alert) => alert.active && alert.expires > now && !replaced.has(alert.id));
}

export function hazardTypeOf(text: string): HazardType {
  if (/cyclon/i.test(text)) return "cyclone";
  if (/flood|inundat/i.test(text)) return "flood";
  if (/thunder|lightning|hail/i.test(text)) return "thunderstorm";
  if (/\brain/i.test(text)) return "heavy_rain";
  if (/wind|squall|gale|storm/i.test(text)) return "strong_wind";
  if (/heat/i.test(text)) return "heatwave";
  if (/cold|frost/i.test(text)) return "cold_wave";
  if (/drought/i.test(text)) return "drought";
  return "other";
}

@Injectable()
export class OfficialAlertsFeed {
  private cache?: { at: number; ok: boolean; value: OfficialAlert[] };
  private loading?: Promise<{ ok: boolean; value: OfficialAlert[] }>;
  private details = new Map<string, OfficialAlert>();
  private polygons = new Map<string, Promise<Ring[] | null>>();

  async near(
    farm: GeoPoint & { precision: string },
    address: FarmAddress,
  ): Promise<{ ok: boolean; hazards: Hazard[] }> {
    const { ok, value } = await this.load();
    let complete = ok;

    const matches = await Promise.all(
      currentAlerts(value).map(async (alert) => {
        const rings = await this.polygonsOf(alert.id);
        if (rings?.some((ring) => pointInPolygon(farm, ring))) return alert;
        // Names are the fallback when the shape is missing or the farm's
        // position is only known to the district.
        const named = containsPlace(alert.area, address.district);
        if (named && (!rings?.length || farm.precision === "district")) return alert;
        if (!rings) complete = false;
        return null;
      }),
    );

    const hazards = matches
      .filter((alert): alert is OfficialAlert => !!alert)
      .map((alert) => ({
        id: `official:${alert.id}`,
        type: hazardTypeOf(`${alert.event} ${/cyclon/i.test(alert.headline) ? "cyclone" : ""}`),
        level: alert.level,
        title: alert.event,
        description: alert.headline,
        source: `Official alert: ${alert.sender} via NDMA SACHET`,
        validUntil: new Date(alert.expires).toISOString(),
        url: `${BASE_URL}/FetchXMLFile?identifier=${alert.id}`,
      }));
    return { ok: complete, hazards };
  }

  private load() {
    // An incomplete download is retried after a minute instead of ten.
    if (this.cache && Date.now() - this.cache.at < (this.cache.ok ? FRESH_MS : 60_000)) {
      return Promise.resolve(this.cache);
    }
    this.loading ??= this.download()
      .then((result) => (this.cache = { at: Date.now(), ...result }))
      .catch(() => ({
        ok: false,
        value: this.cache && Date.now() - this.cache.at < USABLE_MS ? this.cache.value : [],
      }))
      .finally(() => (this.loading = undefined));
    return this.loading;
  }

  private async download() {
    const rss = await getText(`${BASE_URL}/rss/rss_india.xml`);
    // SACHET answers with either RSS or an HTML listing of the same alerts.
    if (!rss.includes("<channel>") && !rss.includes("FetchXMLFile?identifier=")) throw new Error("Unexpected SACHET response");
    // Only numeric ids are ever placed in a URL; links from the feed are not followed.
    const ids = [...new Set([...rss.matchAll(/<guid[^>]*>(\d+)<\/guid>|FetchXMLFile\?identifier=(\d+)/g)].map((match) => match[1] ?? match[2]))];
    const missing = ids.filter((id) => !this.details.has(id));

    let ok = true;
    for (let i = 0; i < missing.length; i += PARALLEL_DOWNLOADS) {
      await Promise.all(
        missing.slice(i, i + PARALLEL_DOWNLOADS).map(async (id) => {
          try {
            this.details.set(id, parseCapAlert(id, await getText(`${BASE_URL}/FetchXMLFile?identifier=${id}`)));
          } catch {
            ok = false;
          }
        }),
      );
    }

    const listed = new Set(ids);
    for (const id of this.details.keys()) if (!listed.has(id)) this.details.delete(id);
    for (const id of this.polygons.keys()) if (!listed.has(id)) this.polygons.delete(id);
    return { ok, value: [...this.details.values()] };
  }

  private polygonsOf(id: string): Promise<Ring[] | null> {
    if (!this.polygons.has(id)) {
      const request = getText(`${BASE_URL}/FetchPolygonXMLFile?identifier=${id}`)
        .then(parsePolygons)
        .catch(() => {
          this.polygons.delete(id);
          return null;
        });
      this.polygons.set(id, request);
    }
    return this.polygons.get(id)!;
  }
}
