/**
 * Optional reverse geocoding for the supervisor location picker.
 *
 * The application already uses a free forward geocoder (Open-Meteo) for farm
 * addresses. Reverse geocoding is a *convenience* here: it prefills the
 * structured address from a GPS point so a supervisor does not have to type a
 * locality that the phone already knows.
 *
 * Rules:
 *  - Never required. If it is unavailable, disabled or slow, the supervisor
 *    types the address manually and verification proceeds normally.
 *  - Never called by submit/approval. Only an explicit "look up address"
 *    action in the UI reaches this module.
 *  - Provider is OpenStreetMap Nominatim (free, no API key). It is disabled
 *    unless a contact User-Agent is configured, as their usage policy requires.
 */
import { getJson } from "../../farm-weather/sources/http.util";

const DEFAULT_BASE_URL = "https://nominatim.openstreetmap.org";
const TIMEOUT_MS = 3000;
const CACHE_TTL_MS = 24 * 60 * 60_000;
const CACHE_LIMIT = 500;

export interface ReverseGeocodedAddress {
  locality: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  pinCode: string | null;
  displayName: string | null;
}

export interface ReverseGeocodeResult {
  available: boolean;
  address?: ReverseGeocodedAddress;
}

type CacheEntry = { expiresAt: number; result: ReverseGeocodeResult };

const cache = new Map<string, CacheEntry>();

function isEnabled(): boolean {
  if (process.env.REVERSE_GEOCODING_ENABLED === "false") return false;
  if (process.env.REVERSE_GEOCODING_ENABLED === "true") return true;
  // Default: enable only when an operator has supplied the contact UA required
  // by the public Nominatim service.
  return Boolean(process.env.NOMINATIM_USER_AGENT);
}

function firstString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function toAddress(payload: any): ReverseGeocodedAddress {
  const address = payload?.address ?? {};
  return {
    locality: firstString(
      address.village,
      address.hamlet,
      address.suburb,
      address.neighbourhood,
      address.locality,
    ),
    city: firstString(address.city, address.town, address.municipality),
    district: firstString(address.county, address.state_district, address.district),
    state: firstString(address.state),
    pinCode: firstString(address.postcode),
    displayName: firstString(payload?.display_name),
  };
}

function readCache(key: string): ReverseGeocodeResult | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.result;
}

function writeCache(key: string, result: ReverseGeocodeResult): void {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, result });
}

/** Test-only: clear the in-memory cache. */
export function clearReverseGeocodeCache(): void {
  cache.clear();
}

export async function reverseGeocode(
  latitude: number,
  longitude: number,
): Promise<ReverseGeocodeResult> {
  if (!isEnabled()) return { available: false };

  // ~11 m cache precision: close enough to reuse an address lookup without
  // storing a precise position in a long-lived cache key.
  const key = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
  const cached = readCache(key);
  if (cached) return cached;

  const base = (process.env.NOMINATIM_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const params = new URLSearchParams({
    format: "jsonv2",
    lat: String(latitude),
    lon: String(longitude),
    zoom: "14",
    addressdetails: "1",
  });

  try {
    const payload = await getJson(
      `${base}/reverse?${params.toString()}`,
      {
        headers: {
          "User-Agent":
            process.env.NOMINATIM_USER_AGENT || "ByteFlow/1.0 (supervisor-location)",
          Accept: "application/json",
        },
        timeoutMs: TIMEOUT_MS,
      },
    );
    const result: ReverseGeocodeResult = {
      available: true,
      address: toAddress(payload),
    };
    writeCache(key, result);
    return result;
  } catch {
    // A failed lookup is not an error the applicant needs to resolve.
    return { available: false };
  }
}
