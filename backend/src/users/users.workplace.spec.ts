import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { UsersService } from "./users.service";

/**
 * Supervisor workplace settings.
 *
 * These are unit tests over the service's validation and the exact row it
 * writes. They are deliberately exhaustive about the inputs a client controls
 * (coordinates, PIN, state) because this single endpoint decides where a
 * supervisor appears in the 15 km farmer search.
 */
describe("UsersService.updateSupervisorWorkplace", () => {
  function buildService(seed: any) {
    let row = { ...seed };
    const repository: any = {
      findById: jest.fn(async (id: number) => (Number(id) === Number(row.id) ? { ...row } : null)),
      findRawById: jest.fn(async (id: number) =>
        Number(id) === Number(row.id) ? { ...row } : null,
      ),
      update: jest.fn(async (_id: number, patch: any) => {
        row = { ...row, ...patch };
        return { ...row };
      }),
    };
    const broadcast: any = {
      broadcastUserChange: jest.fn(),
      endSessions: jest.fn(),
    };
    const service = new UsersService(
      repository,
      broadcast,
      {} as any, // CropsService
      {} as any, // TasksService
      {} as any, // IssuesService
      {} as any, // InspectionsService
      {} as any, // farmers repo
      {} as any, // supervisions repo
      {} as any, // worker requests repo
      {} as any, // audit logs repo
      { manager: { query: jest.fn() } } as any, // DataSource
      {} as any, // NotificationsService
      { isRatedRole: () => false, ensureProfile: jest.fn() } as any, // RatingProfilesService
    );
    return { service, repository, broadcast, row: () => row };
  }

  const supervisor = {
    id: 42,
    role: "Supervisor",
    name: "Dr. Rao",
    serviceRadiusKm: "12.0",
  };

  it("persists coordinates, accuracy, the structured address, provenance and confirmation", async () => {
    const { service, repository, broadcast, row } = buildService(supervisor);

    const updated: any = await service.updateSupervisorWorkplace(42, {
      latitude: 15.8281234,
      longitude: 78.0373456,
      accuracyM: 12.5,
      address: "Plot 14, Market Road",
      locality: "Rampur",
      city: "Sricity",
      district: "Tirupati",
      state: "Andhra Pradesh",
      pinCode: "518001",
      source: "GPS",
    });

    expect(repository.update).toHaveBeenCalledTimes(1);
    expect(updated.latitude).toBe(15.8281234);
    expect(updated.longitude).toBe(78.0373456);
    expect(updated.accuracyM).toBe(12.5);
    expect(updated.address).toBe("Plot 14, Market Road");
    expect(updated.locality).toBe("Rampur");
    expect(updated.city).toBe("Sricity");
    expect(updated.district).toBe("Tirupati");
    expect(updated.state).toBe("Andhra Pradesh");
    expect(updated.pinCode).toBe("518001");
    expect(updated.source).toBe("GPS");
    expect(updated.confirmed).toBe(true);
    expect(updated.locationComplete).toBe(true);
    expect(updated.setAt).toBeInstanceOf(Date);
    // The stored row carries the precision-safe value and accuracy.
    expect(row().workplaceAccuracyM).toBe("12.5");
    // An unspecified radius keeps the supervisor's existing setting.
    expect(row().serviceRadiusKm).toBe("12.0");
    expect(broadcast.broadcastUserChange).toHaveBeenCalled();
  });

  it("stores no accuracy for a manually entered point", async () => {
    const { service, row } = buildService(supervisor);
    const updated: any = await service.updateSupervisorWorkplace(42, {
      latitude: 15.8281,
      longitude: 78.0373,
      accuracyM: 35,
      source: "MANUAL",
    });
    expect(updated.source).toBe("MANUAL");
    expect(updated.accuracyM).toBeNull();
    expect(row().workplaceAccuracyM).toBeNull();
  });

  it("rejects a nonsensical accuracy", async () => {
    const { service, repository } = buildService(supervisor);
    await expect(
      service.updateSupervisorWorkplace(42, {
        latitude: 15.8281,
        longitude: 78.0373,
        accuracyM: -1,
        source: "GPS",
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it("labels a manually entered point as MANUAL", async () => {
    const { service } = buildService(supervisor);
    const updated: any = await service.updateSupervisorWorkplace(42, {
      latitude: 15.8281,
      longitude: 78.0373,
      source: "SOMETHING_ELSE",
    });
    expect(updated.source).toBe("MANUAL");
    expect(updated.confirmed).toBe(true);
  });

  it("rejects a latitude outside -90..90 and writes nothing", async () => {
    const { service, repository } = buildService(supervisor);
    await expect(
      service.updateSupervisorWorkplace(42, { latitude: 91, longitude: 78 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it("rejects a longitude outside -180..180", async () => {
    const { service, repository } = buildService(supervisor);
    await expect(
      service.updateSupervisorWorkplace(42, { latitude: 15, longitude: -180.5 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it("rejects missing coordinates instead of silently saving 0,0", async () => {
    const { service, repository } = buildService(supervisor);
    await expect(
      service.updateSupervisorWorkplace(42, { latitude: null as any, longitude: null as any }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.updateSupervisorWorkplace(42, { latitude: "" as any, longitude: "" as any }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it("rejects a malformed PIN code", async () => {
    const { service, repository } = buildService(supervisor);
    await expect(
      service.updateSupervisorWorkplace(42, {
        latitude: 15.8281,
        longitude: 78.0373,
        pinCode: "01234",
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it("rejects a state that is not an Indian state or UT", async () => {
    const { service, repository } = buildService(supervisor);
    await expect(
      service.updateSupervisorWorkplace(42, {
        latitude: 15.8281,
        longitude: 78.0373,
        state: "Atlantis",
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it("refuses to set a workplace for a non-supervisor", async () => {
    const { service, repository } = buildService({ id: 7, role: "Farmer" });
    await expect(
      service.updateSupervisorWorkplace(7, { latitude: 15.8281, longitude: 78.0373 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it("rejects a service radius above the configured discovery limit", async () => {
    const { service, repository } = buildService(supervisor);
    await expect(
      service.updateSupervisorWorkplace(42, {
        latitude: 15.8281,
        longitude: 78.0373,
        serviceRadiusKm: 400,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.update).not.toHaveBeenCalled();
  });
});
