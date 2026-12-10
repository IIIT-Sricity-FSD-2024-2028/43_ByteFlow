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

