import { GeoPoint } from "./farm-weather.types";

const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];

/** Where `to` lies as seen from `from`. */
export function compassDirection(from: GeoPoint, to: GeoPoint): string {
  const rad = Math.PI / 180;
  const dLon = (to.longitude - from.longitude) * rad;
  const y = Math.sin(dLon) * Math.cos(to.latitude * rad);
  const x =
    Math.cos(from.latitude * rad) * Math.sin(to.latitude * rad) -
    Math.sin(from.latitude * rad) * Math.cos(to.latitude * rad) * Math.cos(dLon);
  const degrees = (Math.atan2(y, x) / rad + 360) % 360;
  return COMPASS[Math.round(degrees / 45) % 8];
}

/** Ray-casting point-in-polygon; ring points are [latitude, longitude]. */
export function pointInPolygon(point: GeoPoint, ring: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [latI, lonI] = ring[i];
    const [latJ, lonJ] = ring[j];
    if (
      latI > point.latitude !== latJ > point.latitude &&
      point.longitude < ((lonJ - lonI) * (point.latitude - latI)) / (latJ - latI) + lonI
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/** Lower-case, accent-free, punctuation-free form used to compare place names. */
export function normalisePlace(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function containsPlace(text: unknown, place: unknown): boolean {
  const needle = normalisePlace(place);
  return !!needle && ` ${normalisePlace(text)} `.includes(` ${needle} `);
}
