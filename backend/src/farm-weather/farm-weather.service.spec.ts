import { DataSource } from "typeorm";
import { Crop } from "../crops/entities/crop.entity";
import { Notification } from "../notifications/entities/notification.entity";
import { NotificationsService } from "../notifications/notifications.service";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { User } from "../users/entities/user.entity";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";
import { FarmLocation } from "./entities/farm-location.entity";
import { WeatherWarning } from "./entities/weather-warning.entity";
import { FarmLocationService } from "./farm-location.service";
import { FarmWeatherService } from "./farm-weather.service";
import { WeatherMonitorService } from "./weather-monitor.service";

describe("FarmWeatherService (database)", () => {
  let ds: DataSource;
  let service: FarmWeatherService;
  let monitor: WeatherMonitorService;
  let farmer: User;
  let supervisor: User;
  let stranger: User;

  const geocoder = { locate: jest.fn() };
  const forecasts = { get: jest.fn() };
  const official = { near: jest.fn() };
  const cyclones = { near: jest.fn() };
  const gateway = { notifyUser: jest.fn() };
  const warning = { hazardType: "cyclone", severity: "high", title: "Cyclone", message: "Take shelter", validHours: 24 };

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    const users = ds.getRepository(User);
    const supervisions = ds.getRepository(Supervision);
    const notifications = new NotificationsService(ds.getRepository(Notification), users);
    service = new FarmWeatherService(
      users, supervisions, ds.getRepository(Crop), ds.getRepository(WeatherWarning),
      new FarmLocationService(ds.getRepository(FarmLocation), users, geocoder as any),
      forecasts as any, official as any, cyclones as any, notifications, gateway as any,
    );
    monitor = new WeatherMonitorService(supervisions, users, service, notifications);
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    jest.clearAllMocks();
    geocoder.locate.mockResolvedValue({ latitude: 18.3, longitude: 83.9, precision: "village" });
    forecasts.get.mockResolvedValue({ days: [], current: {} });
    official.near.mockResolvedValue({ ok: true, hazards: [] });
    cyclones.near.mockResolvedValue({ ok: true, hazards: [] });

    const add = (name: string, role: string, extra = {}) =>
      ds.getRepository(User).save({
        name, role, email: `${name}@spec.local`, status: "active", ...extra,
      } as any) as Promise<User>;
    farmer = await add("farmer", "Farmer", {
      phone: "9000000001",
      resetTokenHash: "secret",
      farmerProfile: { location: { villageTown: "A", district: "Srikakulam", state: "Andhra Pradesh" }, farmArea: 5 },
    });
    supervisor = await add("supervisor", "Supervisor");
    stranger = await add("stranger", "Supervisor");
    await ds.getRepository(Supervision).save({ farmerId: farmer.id, supervisorId: supervisor.id, status: "accepted" });
  });

  it("shows farm and current crops without any account secrets", async () => {
    await ds.getRepository(Crop).save([
      { name: "Paddy", area: 3, estimatedBudget: 0, expectedYield: 0, createdBy: farmer.id, status: "growing", soilType: "Clay" },
      { name: "Maize", area: 1, estimatedBudget: 0, expectedYield: 0, createdBy: farmer.id, status: "harvested" },
    ] as any);
    const details = await service.getFarmerDetails(supervisor.id, farmer.id);
    expect(details.farmer).toMatchObject({ phone: "9000000001", farmArea: 5 });
    expect(details.crops.map((crop) => crop.name)).toEqual(["Paddy"]);
    expect(details.harvestedCount).toBe(1);
    expect(JSON.stringify(details)).not.toContain("secret");
  });

  it("refuses supervisors who are not supervising the farmer", async () => {
    await expect(service.getFarmerDetails(stranger.id, farmer.id)).rejects.toThrow(/currently supervising/);
    await expect(service.sendWarning(stranger.id, farmer.id, warning)).rejects.toThrow(/currently supervising/);
    expect(await service.listSupervisedFarmers(stranger.id)).toEqual([]);
  });

  it.each(["pending", "cancelled", "rejected"])("refuses access while the supervision is %s", async (status) => {
    await ds.getRepository(Supervision).update({ farmerId: farmer.id }, { status } as any);
    await expect(service.getFarmerDetails(supervisor.id, farmer.id)).rejects.toThrow(/currently supervising/);
  });

  it("delivers a warning and reports the acknowledgement once", async () => {
    const sent = await service.sendWarning(supervisor.id, farmer.id, warning);
    expect(await service.getMyWarnings(farmer.id)).toHaveLength(1);
    await expect(service.acknowledge(stranger.id, sent.id)).rejects.toThrow(/not found/i);
    await service.acknowledge(farmer.id, sent.id);
    await service.acknowledge(farmer.id, sent.id);
    const seen = await ds.getRepository(Notification).countBy({ userId: supervisor.id });
    expect(seen).toBe(1);
  });

  it("hides expired warnings", async () => {
    const sent = await service.sendWarning(supervisor.id, farmer.id, warning);
    await ds.getRepository(WeatherWarning).update(sent.id, { validUntil: new Date(Date.now() - 1000) });
    expect(await service.getMyWarnings(farmer.id)).toEqual([]);
  });

  it("never calls the weather clear when a source failed", async () => {
    expect((await service.assess(farmer)).risk).toBe("clear");
    official.near.mockResolvedValue({ ok: false, hazards: [] });
    expect((await service.assess(farmer)).risk).toBe("unknown");
  });

  it("reports an unknown risk when the farm cannot be located", async () => {
    geocoder.locate.mockResolvedValue(null);
    expect((await service.assess(farmer)).risk).toBe("unknown");
  });

  it("looks the farm up again only when the address changes", async () => {
    await service.assess(farmer);
    await service.assess(farmer);
    expect(geocoder.locate).toHaveBeenCalledTimes(1);
    farmer.farmerProfile.location.villageTown = "B";
    await service.assess(farmer);
    expect(geocoder.locate).toHaveBeenCalledTimes(2);
  });

  it("alerts the supervisor once a day per hazard", async () => {
    cyclones.near.mockResolvedValue({
      ok: true,
      hazards: [{ id: "c", type: "cyclone", level: "high", title: "Cyclone", description: "", source: "test" }],
    });
    const now = new Date("2026-11-22T06:00:00Z");
    await monitor.run(now);
    await monitor.run(now);
    expect(await ds.getRepository(Notification).countBy({ type: "weather_alert", userId: supervisor.id })).toBe(1);
    expect(await ds.getRepository(Notification).countBy({ userId: stranger.id })).toBe(0);
  });

  it.each(["low", "medium", "high"])("puts %s alerts in the supervisor's alerts and tells the farmer nothing", async (level) => {
    cyclones.near.mockResolvedValue({
      ok: true,
      hazards: [{ id: "c", type: "cyclone", level, title: "Cyclone", description: "", source: "test" }],
    });
    await monitor.run();
    await service.listSupervisedFarmers(supervisor.id);
    await service.getFarmerDetails(supervisor.id, farmer.id);

    const [alert] = await ds.getRepository(Notification).findBy({ userId: supervisor.id });
    expect(alert.title).toContain(level.toUpperCase());
    expect(alert.link).toBe(`/supervisor/weather-alerts?level=${level}`);
    expect(await ds.getRepository(Notification).countBy({ userId: farmer.id })).toBe(0);
    expect(await ds.getRepository(WeatherWarning).count()).toBe(0);
    expect(gateway.notifyUser).not.toHaveBeenCalled();

    await service.sendWarning(supervisor.id, farmer.id, warning);
    expect(await ds.getRepository(Notification).countBy({ userId: farmer.id })).toBe(1);
  });

  it("raises one notification per hazard type, at its highest level", async () => {
    cyclones.near.mockResolvedValue({
      ok: true,
      hazards: ["low", "high", "medium"].map((level) => ({
        id: level, type: "cyclone", level, title: "Cyclone", description: "", source: "test",
      })),
    });
    await monitor.run();
    const alerts = await ds.getRepository(Notification).findBy({ userId: supervisor.id });
    expect(alerts).toHaveLength(1);
    expect(alerts[0].title).toContain("HIGH");
  });
});
