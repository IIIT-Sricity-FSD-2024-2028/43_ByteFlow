import {
  clearReverseGeocodeCache,
  reverseGeocode,
} from "./reverse-geocoder";

describe("reverseGeocode", () => {
  const originalFetch = global.fetch;
  const envKeys = [
    "REVERSE_GEOCODING_ENABLED",
    "NOMINATIM_USER_AGENT",
    "NOMINATIM_BASE_URL",
  ] as const;
  const originalEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of envKeys) {
      originalEnv[key] = process.env[key];
      delete process.env[key];
    }
    clearReverseGeocodeCache();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    for (const key of envKeys) {
      if (originalEnv[key] === undefined) delete process.env[key];
      else process.env[key] = originalEnv[key];
    }
    clearReverseGeocodeCache();
  });

  it("is disabled unless an operator opts in", async () => {
    global.fetch = jest.fn() as any;
    const result = await reverseGeocode(15.8281, 78.0373);
    expect(result).toEqual({ available: false });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("maps a Nominatim address when enabled", async () => {
    process.env.REVERSE_GEOCODING_ENABLED = "true";
    process.env.NOMINATIM_USER_AGENT = "ByteFlow-Test/1.0 (test@example.com)";
    global.fetch = jest.fn(async () => ({
      ok: true,
      text: async () =>
        JSON.stringify({
          display_name: "Rampur, Tirupati, Andhra Pradesh, India",
          address: {
            village: "Rampur",
            town: "Sricity",
            county: "Tirupati",
            state: "Andhra Pradesh",
            postcode: "518001",
          },
        }),
    })) as any;

    const result = await reverseGeocode(15.8281, 78.0373);
    expect(result.available).toBe(true);
    expect(result.address).toEqual({
      locality: "Rampur",
      city: "Sricity",
      district: "Tirupati",
      state: "Andhra Pradesh",
      pinCode: "518001",
      displayName: "Rampur, Tirupati, Andhra Pradesh, India",
    });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it("caches lookups so a repeated GPS point does not hit the provider", async () => {
    process.env.REVERSE_GEOCODING_ENABLED = "true";
    process.env.NOMINATIM_USER_AGENT = "ByteFlow-Test/1.0";
    global.fetch = jest.fn(async () => ({
      ok: true,
      text: async () => JSON.stringify({ address: { state: "Andhra Pradesh" } }),
    })) as any;

    await reverseGeocode(15.8281, 78.0373);
    await reverseGeocode(15.8281001, 78.0373001);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it("degrades to unavailable when the provider fails", async () => {
    process.env.REVERSE_GEOCODING_ENABLED = "true";
    process.env.NOMINATIM_USER_AGENT = "ByteFlow-Test/1.0";
    global.fetch = jest.fn(async () => {
      throw new Error("network down");
    }) as any;

    await expect(reverseGeocode(15.8281, 78.0373)).resolves.toEqual({
      available: false,
    });
  });
});
