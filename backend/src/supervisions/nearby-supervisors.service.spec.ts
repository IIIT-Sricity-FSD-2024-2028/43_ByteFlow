import { NearbySupervisorsService } from "./nearby-supervisors.service";

/** Kurnool, Andhra Pradesh — reference farm. */
const FARM = { latitude: 15.8281, longitude: 78.0373 };

/** Point `km` away along a bearing (0 = north, 90 = east). */
function offsetKm(
  origin: { latitude: number; longitude: number },
  km: number,
  bearingDegrees = 0,
): { latitude: number; longitude: number } {
  const R = 6371.0088;
  const bearing = (bearingDegrees * Math.PI) / 180;
  const lat1 = (origin.latitude * Math.PI) / 180;
  const lon1 = (origin.longitude * Math.PI) / 180;
  const delta = km / R;
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(delta) +
      Math.cos(lat1) * Math.sin(delta) * Math.cos(bearing),
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(bearing) * Math.sin(delta) * Math.cos(lat1),
      Math.cos(delta) - Math.sin(lat1) * Math.sin(lat2),
    );
  return { latitude: (lat2 * 180) / Math.PI, longitude: (lon2 * 180) / Math.PI };
}

type Candidate = {
  id: number;
  verificationStatus?: string;
  coordinates?: { latitude: number; longitude: number } | null;
};

function makeUser(id: number, point: { latitude: number; longitude: number } | null) {
  return {
    id,
    role: "Supervisor",
    name: `Supervisor ${id}`,
    isVerified: true,
    approvedByAdmin: true,
    isActive: true,
    status: "VERIFIED",
    workplaceLatitude: point ? String(point.latitude.toFixed(7)) : null,
    workplaceLongitude: point ? String(point.longitude.toFixed(7)) : null,
    workplaceLocality: "Rampur",
    workplaceCity: "Sricity",
    workplaceDistrict: "Tirupati",
    workplaceState: "Andhra Pradesh",
    // Sensitive values that must never reach a farmer response.
    workplaceAddress: "Plot 14, Market Road",
    workplacePin: "518001",
    workplaceAccuracyM: "12.5",
  };
}

describe("NearbySupervisorsService", () => {
  const KEY = "SUPERVISOR_DISCOVERY_RADIUS_KM";
  const original = process.env[KEY];
  let candidates: any[] = [];
  let verificationRows: any[] = [];
  let farm: { latitude: number; longitude: number } | null = FARM;

  const users = {
    createQueryBuilder: jest.fn(() => {
      const qb: any = {};
      qb.where = jest.fn(() => qb);
      qb.andWhere = jest.fn(() => qb);
      qb.getMany = jest.fn(async () => candidates);
      return qb;
    }),
    findOne: jest.fn(),
  };
  const verifications = {
    find: jest.fn(async () => verificationRows),
    findOne: jest.fn(async () => verificationRows[0] ?? null),
  };
  const farmLocations = {
    getCoordinates: jest.fn(async () => farm),
  };
  const plans = {
    getPlansForSupervisor: jest.fn(async () => []),
    getSupervisorCapacity: jest.fn(async () => ({ availableSlots: 2, isFull: false })),
  };

  const service = new NearbySupervisorsService(
    users as any,
    verifications as any,
    farmLocations as any,
    plans as any,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    farm = FARM;
    candidates = [];
    verificationRows = [];
    users.findOne.mockResolvedValue(null);
    process.env[KEY] = "15";
  });

  afterEach(() => {
    if (original === undefined) delete process.env[KEY];
    else process.env[KEY] = original;
  });

  function seed(distances: Array<{ id: number; km: number; bearing?: number; status?: string }>) {
    candidates = distances.map(({ id, km, bearing }) =>
      makeUser(id, offsetKm(FARM, km, bearing ?? 0)),
    );
    verificationRows = distances.map(({ id, status }) => ({
      userId: id,
      status: status ?? "VERIFIED",
      program: "B.Sc. (Hons.) Agriculture",
      specialization: null,
      institutionName: "Test University",
      experienceYears: 5,
      certifications: [],
    }));
  }

  it("includes the exact boundary and excludes just outside it, sorted by distance", async () => {
    seed([
      { id: 4, km: 20 },
      { id: 3, km: 15.1 },
      { id: 2, km: 15.0 },
      { id: 1, km: 14.9 },
    ]);

    const result = await service.findNearby(7);
    expect(result.radiusKm).toBe(15);
    expect(result.maxRadiusKm).toBe(15);
    expect(result.supervisors.map((s: any) => s.id)).toEqual([1, 2]);
    expect(result.total).toBe(2);
  });

  it("honours a centrally configured 10 km radius without changing the algorithm", async () => {
    process.env[KEY] = "10";
    seed([
      { id: 1, km: 9.9 },
      { id: 2, km: 10.0 },
      { id: 3, km: 10.1 },
    ]);

    const result = await service.findNearby(7);
    expect(result.radiusKm).toBe(10);
    expect(result.maxRadiusKm).toBe(10);
    expect(result.supervisors.map((s: any) => s.id)).toEqual([1, 2]);
  });

  it("clamps a client-supplied radius to the configured maximum", async () => {
    seed([{ id: 1, km: 14.9 }, { id: 2, km: 20 }]);
    const result = await service.findNearby(7, { radiusKm: 500 });
    expect(result.radiusKm).toBe(15);
    expect(result.supervisors.map((s: any) => s.id)).toEqual([1]);
  });

  it("never exposes exact coordinates, street address or PIN to the farmer", async () => {
    seed([{ id: 1, km: 3.2 }]);
    const result = await service.findNearby(7);
    const supervisor: any = result.supervisors[0];

    expect(supervisor).not.toHaveProperty("workplace");
    expect(supervisor).not.toHaveProperty("workplaceLatitude");
    expect(supervisor).not.toHaveProperty("workplaceLongitude");
    expect(supervisor).not.toHaveProperty("workplaceAddress");
    expect(supervisor).not.toHaveProperty("workplacePinCode");
    expect(supervisor.workplaceLocality).toBe("Rampur");
    expect(supervisor.workplaceDistrict).toBe("Tirupati");
    expect(supervisor.distanceKm).toBe(3.2);
  });

  it("excludes a record that is not VERIFIED even when the account flags say approved", async () => {
    seed([{ id: 1, km: 3, status: "PENDING_VERIFICATION" }]);
    const result = await service.findNearby(7);
    expect(result.supervisors).toEqual([]);
  });

  it("excludes a supervisor with missing coordinates", async () => {
    candidates = [makeUser(1, null)];
    verificationRows = [{ userId: 1, status: "VERIFIED" }];
    const result = await service.findNearby(7);
    expect(result.supervisors).toEqual([]);
  });

  it("returns an actionable payload when the farmer has no farm location", async () => {
    farm = null;
    const result = await service.findNearby(7);
    expect(result.requiresFarmLocation).toBe(true);
    expect(result.supervisors).toEqual([]);
    expect(result.message).toMatch(/farm location/i);
  });

  it("re-checks the configured radius at selection time", async () => {
    process.env[KEY] = "10";
    const point = offsetKm(FARM, 10.2, 90);
    users.findOne.mockResolvedValue(makeUser(9, point));
    verificationRows = [{ userId: 9, status: "VERIFIED" }];

    await expect(service.assertSelectable(7, 9)).rejects.toThrow(
      /outside the 10 km service limit/i,
    );
  });
});
