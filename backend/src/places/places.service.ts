import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const UNAVAILABLE = 'Place lookup is unavailable right now.';
const MAX_WAITING = 5;
const CACHE_SIZE = 500;

interface Place {
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: Record<string, string | undefined>;
}

// Proxy to the geocoder: one request a second and cached, as the public Nominatim usage policy asks.
// The limit and cache are per server process.
@Injectable()
export class PlacesService {
  private readonly cache = new Map<string, unknown>();
  private queue: Promise<unknown> = Promise.resolve();
  private waiting = 0;
  private last = 0;

  constructor(private readonly config: ConfigService) {}

  async search(query: string) {
    const found = (await this.get('search', { q: query, countrycodes: 'in', limit: '5' })) as Place[];
    if (!Array.isArray(found)) throw new ServiceUnavailableException(UNAVAILABLE);
    return found.map((p) => ({ label: p.display_name ?? '', latitude: Number(p.lat), longitude: Number(p.lon) }));
  }

  async reverse(latitude: number, longitude: number) {
    const found = (await this.get('reverse', { lat: latitude.toFixed(5), lon: longitude.toFixed(5), zoom: '18' })) as Place;
    const address = found.address ?? {};
    return {
      state: address.state ?? null,
      districts: [address.state_district, address.county, address.district, address.city_district].filter(Boolean),
      pinCode: address.postcode?.replace(/\s/g, '') ?? null,
    };
  }

  private async get(path: string, params: Record<string, string>) {
    const base = this.config.get<string>('GEOCODER_URL');
    if (!base) throw new ServiceUnavailableException(UNAVAILABLE);
    const search = new URLSearchParams({ ...params, format: 'jsonv2', addressdetails: '1', 'accept-language': 'en' });
    const url = `${base.replace(/\/$/, '')}/${path}?${search}`;
    if (this.cache.has(url)) return this.cache.get(url);
    if (this.waiting >= MAX_WAITING) throw new ServiceUnavailableException(UNAVAILABLE);
    this.waiting++;
    const run = this.queue.then(async () => {
      await new Promise((done) => setTimeout(done, Math.max(0, this.last + 1000 - Date.now())));
      this.last = Date.now();
      const response = await fetch(url, { headers: { 'User-Agent': 'FarmOps/0.1' }, signal: AbortSignal.timeout(6000) });
      if (!response.ok) throw new Error(`Geocoder answered ${response.status}`);
      return response.json();
    });
    this.queue = run.catch(() => undefined);
    try {
      const body = await run;
      if (this.cache.size >= CACHE_SIZE) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(url, body);
      return body;
    } catch {
      throw new ServiceUnavailableException(UNAVAILABLE);
    } finally {
      this.waiting--;
    }
  }
}
