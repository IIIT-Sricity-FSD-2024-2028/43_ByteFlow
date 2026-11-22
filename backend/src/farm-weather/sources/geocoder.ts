import { Injectable } from "@nestjs/common";
import { haversineMeters } from "../../attendance/location.util";
import { GeoPoint } from "../farm-weather.types";
import { containsPlace, normalisePlace } from "../geo.util";
import { getJson } from "./http.util";

const SEARCH_URL = "https://geocoding-api.open-meteo.com/v1/search";
const MAX_VILLAGE_DISTANCE_M = 100_000;
const NOT_FOUND_TTL_MS = 60 * 60_000;

export interface FarmAddress {
  villageTown?: string;
  district?: string;
  state?: string;
}

/**
 * Turns a typed address into coordinates. Village names repeat across India,
 * so a match outside the farmer's state, or far from their district, is
 * rejected: no location is better than weather for the wrong village.
 */
export function chooseLocation(
  address: FarmAddress,
  villages: any[],
  districts: any[],
): (GeoPoint & { precision: "village" | "district" }) | null {
  if (!normalisePlace(address.state)) return null;
  const inState = (place: any) =>
    containsPlace(place.admin1, address.state) || containsPlace(address.state, place.admin1);
  const inDistrict = (place: any) =>
    containsPlace(place.admin2, address.district) || containsPlace(place.admin3, address.district);

  const district = districts.find(
    (place) => inState(place) && (containsPlace(place.name, address.district) || inDistrict(place)),
  );
  const candidates = villages.filter(inState);
  let village = candidates.find(inDistrict);
  if (!village && district) {
    // Districts get split and renamed, so also accept a village close to it.
    village = candidates
      .map((place) => ({ place, distance: haversineMeters(district, place) }))
      .filter((item) => item.distance <= MAX_VILLAGE_DISTANCE_M)
      .sort((a, b) => a.distance - b.distance)[0]?.place;
  }

  const found = village || district;
  if (!found) return null;
  return {
    latitude: found.latitude,
    longitude: found.longitude,
    precision: village ? "village" : "district",
  };
}

@Injectable()
export class Geocoder {
  private readonly notFound = new Map<string, number>();

  async locate(address: FarmAddress) {
    const key = [address.villageTown, address.district, address.state].map(normalisePlace).join("|");
    if (Date.now() - (this.notFound.get(key) ?? 0) < NOT_FOUND_TTL_MS) return null;

    const [villages, districts] = await Promise.all([
      this.search(address.villageTown),
      this.search(String(address.district ?? "").replace(/\s+district$/i, "")),
    ]);
    const found = chooseLocation(address, villages, districts);
    if (!found) this.notFound.set(key, Date.now());
    return found;
  }

  private async search(name?: string): Promise<any[]> {
    if (!name?.trim()) return [];
    const query = new URLSearchParams({ name: name.trim(), count: "50", countryCode: "IN" });
    return (await getJson(`${SEARCH_URL}?${query}`)).results ?? [];
  }
}
