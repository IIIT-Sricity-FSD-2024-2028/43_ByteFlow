import { DataSource, Repository } from "typeorm";
import { SupervisionsService } from "./supervisions.service";
import { PlansService } from "../plans/plans.service";
import { User } from "../users/entities/user.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";
import { FarmLocation } from "../farm-weather/entities/farm-location.entity";
import { FarmLocationService } from "../farm-weather/farm-location.service";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("SupervisionsService (database)", () => {
  let ds: DataSource;
  let users: Repository<User>;
  let supervisions: Repository<Supervision>;
  let farmLocations: FarmLocationService;
  let service: SupervisionsService;

  const broadcastGateway: any = {
    broadcastSupervisionChange: jest.fn(),
    broadcastUserChange: jest.fn(),
  };

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    users = ds.getRepository(User);
    supervisions = ds.getRepository(Supervision);
    // A real FarmLocationService: the 15 km gate must be exercised, not stubbed.
    farmLocations = new FarmLocationService(
      ds.getRepository(FarmLocation),
      users,
      { locate: async () => null } as any,
    );
    const plans = new PlansService(supervisions);
    service = new SupervisionsService(
      supervisions,
      users,
      ds.getRepository(SupervisorVerification),
      plans,
      farmLocations,
      broadcastGateway,
      ds,
      { create: jest.fn(async () => ({})), createForUsers: jest.fn(async () => []), createForRole: jest.fn(async () => []) } as any,
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
  });

  async function seedFarmer(data: Partial<User> = {}) {
    return users.save(
      users.create({
        name: "Ramesh",
        firstName: "Ramesh",
        email: `ramesh-${Date.now()}-${Math.random().toString(36).slice(2)}@spec.local`,
        role: "Farmer" as any,
        status: "active",
        farmerProfileCompleted: true,
        ...data,
      } as any) as unknown as User,
    );
  }

  async function seedSupervisor() {
    return users.save(
      users.create({
        name: "Dr. Rao",
        firstName: "Dr",
        email: `rao-${Date.now()}-${Math.random().toString(36).slice(2)}@spec.local`,
        role: "Supervisor" as any,
        status: "VERIFIED",
        isVerified: true,
      } as any) as unknown as User,
    );
  }

  it("returns no_supervisor for a newly registered farmer with a completed profile", async () => {
    const farmer = await seedFarmer();
    const status = await service.getMySupervisionStatus(farmer.id);
    expect(status.state).toBe("no_supervisor");
    expect(status.locked).toBe(true);
    expect(status.showChooseBanner).toBe(true);
    expect(status.hasRequest).toBe(false);
    expect(status.assigned).toBeNull();
  });

  it("returns request_pending after the farmer sends an allocation request", async () => {
    const supervisor = await seedSupervisor();
    const farmer = await seedFarmer();
    await supervisions.save(
      supervisions.create({
        farmerId: farmer.id,
        supervisorId: supervisor.id,
        supervisorName: "Dr. Rao",
        status: "pending",
        planSnapshot: { title: "Standard Plan", price: 2999 },
      } as any),
    );

    const status = await service.getMySupervisionStatus(farmer.id);
    expect(status.state).toBe("request_pending");
    expect(status.locked).toBe(true);
    expect(status.showChooseBanner).toBe(false);
    expect(status.hasRequest).toBe(true);
  });

  it("returns payment_pending after the supervisor accepts but before payment", async () => {
    const supervisor = await seedSupervisor();
    const farmer = await seedFarmer({ paymentStatus: "unpaid" });
    await supervisions.save(
      supervisions.create({
        farmerId: farmer.id,
        supervisorId: supervisor.id,
        supervisorName: "Dr. Rao",
        status: "accepted",
        planSnapshot: { title: "Standard Plan", price: 2999 },
      } as any),
    );

    const status = await service.getMySupervisionStatus(farmer.id);
    expect(status.state).toBe("payment_pending");
    expect(status.locked).toBe(true);
    expect(status.paymentStatus).toBe("unpaid");
    expect((status.assigned as any)?.status).toBe("accepted");
  });

  it("returns unlocked after payment is marked paid", async () => {
    const supervisor = await seedSupervisor();
    const farmer = await seedFarmer({ paymentStatus: "paid" });
    await supervisions.save(
      supervisions.create({
        farmerId: farmer.id,
        supervisorId: supervisor.id,
        supervisorName: "Dr. Rao",
        status: "accepted",
        planSnapshot: { title: "Standard Plan", price: 2999 },
      } as any),
    );

    const status = await service.getMySupervisionStatus(farmer.id);
    expect(status.state).toBe("unlocked");
    expect(status.locked).toBe(false);
    expect(status.paymentStatus).toBe("paid");
  });
});
