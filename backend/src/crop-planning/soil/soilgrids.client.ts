import { Injectable } from "@nestjs/common";

const QUERY_URL = "https://rest.isric.org/soilgrids/v2.0/properties/query";
const TIMEOUT_MS = 20_000;
/** ISRIC asks for fair use (about 5 requests a minute), so calls are spaced out. */
export const MIN_INTERVAL_MS = 12_000;

export interface TopsoilValues {
  ph: number | null;
  organicCarbon: number | null; // %
  totalNitrogen: number | null; // g/kg
}

/** Depth-weighted mean of the 0–5 cm and 5–15 cm layers (weights 5 and 10). */
function topsoil(layer: any, factor: number): number | null {
  const byLabel = new Map<string, number | null>((layer?.depths ?? []).map((d: any) => [d.label, d.values?.mean ?? null]));
  const a = byLabel.get("0-5cm");
  const b = byLabel.get("5-15cm");
  if (a === null || a === undefined || b === null || b === undefined) return null;
  return Math.round(((a * 5 + b * 10) / 15 / factor) * 100) / 100;
}

/** SoilGrids returns whole numbers: pH×10, SOC in dg/kg, nitrogen in cg/kg. */
export function parseSoilGrids(body: any): TopsoilValues {
  const layers = new Map<string, any>((body?.properties?.layers ?? []).map((l: any) => [l.name, l]));
  const socGkg = topsoil(layers.get("soc"), 10); // dg/kg -> g/kg
  return {
    ph: topsoil(layers.get("phh2o"), 10),
    organicCarbon: socGkg === null ? null : Math.round(socGkg * 10) / 100, // g/kg -> %
    totalNitrogen: topsoil(layers.get("nitrogen"), 100), // cg/kg -> g/kg
  };
}

/** Topsoil pH, organic carbon and total nitrogen for one point, from ISRIC SoilGrids. */
@Injectable()
export class SoilGridsClient {
  private queue: Promise<unknown> = Promise.resolve();
  private last = 0;

  /** Calls run one at a time, at least MIN_INTERVAL_MS apart. */
  topsoil(latitude: number, longitude: number): Promise<TopsoilValues> {
    const run = async () => {
      const wait = this.last + MIN_INTERVAL_MS - Date.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      this.last = Date.now();
      const params = new URLSearchParams({ lon: longitude.toFixed(5), lat: latitude.toFixed(5), value: "mean" });
      for (const p of ["phh2o", "soc", "nitrogen"]) params.append("property", p);
      for (const d of ["0-5cm", "5-15cm"]) params.append("depth", d);
      const response = await fetch(`${QUERY_URL}?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!response.ok) throw new Error(`SoilGrids answered ${response.status}`);
      return parseSoilGrids(await response.json());
    };
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
