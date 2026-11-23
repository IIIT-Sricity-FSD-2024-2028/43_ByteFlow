import { DataSource, Repository } from "typeorm";
import { OnboardingService } from "./onboarding.service";
import { User } from "../users/entities/user.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("OnboardingService State Machine (database)", () => {
  let ds: DataSource;
  let users: Repository<User>;
  let supervisions: Repository<Supervision>;
  let service: OnboardingService;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    users = ds.getRepository(User);
    supervisions = ds.getRepository(Supervision);
    service = new OnboardingService(users, supervisions, {} as any);
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
  });

  async function seedSupervisor() {
    return users.save(
      users.create({
        name: "Dr. Rao",
        firstName: "Dr",
        email: `sup-${Date.now()}-${Math.random().toString(36).slice(2)}@test.local`,
        role: "Supervisor" as any,
        status: "VERIFIED",
      } as any) as unknown as User,
    );
  }

  async function seedFarmer(data: Partial<User> = {}) {
    return users.save(
      users.create({
        name: "Farmer",
        firstName: "Farmer",
        email: `farmer-${Date.now()}-${Math.random().toString(36).slice(2)}@test.local`,
        role: "Farmer" as any,
        status: "active",
        ...data,
      } as any) as unknown as User,
    );
  }

  it("sends a new farmer without a location to choose a supervisor", async () => {
    const farmer = await seedFarmer({ farmerProfileCompleted: false });
    const onboarding = await service.getFarmerOnboarding(farmer.id);
    expect(onboarding.state).toBe("no_supervisor");
    expect(onboarding.locked).toBe(true);
    expect(onboarding.message).toBe(
      "Please choose a supervisor. You will enter your farm location when you request a plan.",
    );
  });

  it("returns no_supervisor when the profile is complete but no request exists", async () => {
    const farmer = await seedFarmer({ farmerProfileCompleted: true });
    const onboarding = await service.getFarmerOnboarding(farmer.id);
    expect(onboarding.state).toBe("no_supervisor");
    expect(onboarding.locked).toBe(true);
  });

  it("returns request_pending for a pending supervision request", async () => {
    const supervisor = await seedSupervisor();
    const farmer = await seedFarmer({ farmerProfileCompleted: true });
    await supervisions.save(
      supervisions.create({
        farmerId: farmer.id,
        supervisorId: supervisor.id,
        supervisorName: "Dr. Rao",
        status: "pending",
      } as any),
    );
    const onboarding = await service.getFarmerOnboarding(farmer.id);
    expect(onboarding.state).toBe("request_pending");
    expect(onboarding.locked).toBe(true);
    expect(onboarding.message).toBe("Your supervisor request is pending approval.");
  });

  it("returns payment_pending for an accepted request with unpaid payment", async () => {
    const supervisor = await seedSupervisor();
    const farmer = await seedFarmer({
      farmerProfileCompleted: true,
      paymentStatus: "unpaid",
    });
    await supervisions.save(
      supervisions.create({
        farmerId: farmer.id,
        supervisorId: supervisor.id,
        supervisorName: "Dr. Rao",
        status: "accepted",
        planSnapshot: { title: "Gold Plan", price: 4999 },
      } as any),
    );
    const onboarding = await service.getFarmerOnboarding(farmer.id);
    expect(onboarding.state).toBe("payment_pending");
    expect(onboarding.locked).toBe(true);
    expect(onboarding.allocationAccepted).toBe(true);
    expect(onboarding.paymentStatus).toBe("unpaid");
  });

  it("returns unlocked when the request is accepted and payment is paid", async () => {
    const supervisor = await seedSupervisor();
    const farmer = await seedFarmer({
      farmerProfileCompleted: true,
      paymentStatus: "paid",
    });
    await supervisions.save(
      supervisions.create({
        farmerId: farmer.id,
        supervisorId: supervisor.id,
        supervisorName: "Dr. Rao",
        status: "accepted",
        planSnapshot: { title: "Gold Plan", price: 4999 },
      } as any),
    );
    const onboarding = await service.getFarmerOnboarding(farmer.id);
    expect(onboarding.state).toBe("unlocked");
    expect(onboarding.locked).toBe(false);
    expect(onboarding.allocationAccepted).toBe(true);
    expect(onboarding.paymentStatus).toBe("paid");
    expect(onboarding.message).toBe("");
  });
});
