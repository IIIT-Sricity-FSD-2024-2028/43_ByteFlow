import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import { DataSource, Repository } from "typeorm";
import { OnboardingService } from "./onboarding.service";
import { FarmerOnboardingGuard } from "./farmer-onboarding.guard";
import { SupervisionsService } from "../supervisions/supervisions.service";
import { PlansService } from "../plans/plans.service";
import { PaymentsService } from "../payments/payments.service";
import { User } from "../users/entities/user.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { Payment } from "../payments/entities/payment.entity";
import { Crop } from "../crops/entities/crop.entity";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";
import { FarmLocation } from "../farm-weather/entities/farm-location.entity";
import { FarmLocationService } from "../farm-weather/farm-location.service";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("Farmer Full Lifecycle & Access Control E2E Flow (database)", () => {
  let ds: DataSource;
  let users: Repository<User>;
  let supervisions: Repository<Supervision>;
  let farmLocations: FarmLocationService;
  let onboardingService: OnboardingService;
  let supervisionsService: SupervisionsService;
  let paymentsService: PaymentsService;
  let guard: FarmerOnboardingGuard;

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
    const broadcast: any = {
      broadcastSupervisionChange: jest.fn(),
      broadcastPaymentChange: jest.fn(),
      broadcastUserChange: jest.fn(),
      broadcastMessage: jest.fn(),
    };
    onboardingService = new OnboardingService(users, supervisions, plans, farmLocations);
    supervisionsService = new SupervisionsService(
      supervisions,
      users,
      ds.getRepository(SupervisorVerification),
      plans,
      farmLocations,
      broadcast,
      ds,
      { create: jest.fn(async () => ({})), createForUsers: jest.fn(async () => []), createForRole: jest.fn(async () => []) } as any,
    );
    paymentsService = new PaymentsService(
      broadcast,
      {
        create: jest.fn(async () => ({})),
        createForUsers: jest.fn(async () => []),
        createForRole: jest.fn(async () => []),
      } as any,
      {
        storePaymentProof: jest.fn(),
        resolvePaymentProof: jest.fn(),
        storeIssueAttachment: jest.fn(),
        resolveIssueAttachment: jest.fn(),
      } as any,
      ds.getRepository(Payment),
      users,
      supervisions,
      ds.getRepository(Crop),
      ds,
    );
    guard = new FarmerOnboardingGuard(onboardingService);
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
  });

  function createMockContext(userId: number, role = "Farmer"): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          headers: {
            "x-user-id": userId.toString(),
            "x-role": role,
          },
          user: { id: userId, role },
        }),
      }),
    } as unknown as ExecutionContext;
  }

  it("enforces Register -> Profile -> No Supervisor -> Request -> Accept -> Pay -> Unlock", async () => {
    const supervisor = await users.save(
      users.create({
        name: "Dr. Arvind Kumar",
        firstName: "Arvind",
        email: "arvind@farmops.com",
        role: "Supervisor" as any,
        status: "VERIFIED",
        workplaceLatitude: "15.8500000",
        workplaceLongitude: "78.0500000",
        approvedByAdmin: true,
        isVerified: true,
      } as any) as unknown as User,
    );
    const farmerRecord = await users.save(
      users.create({
        name: "Ramesh Farmer",
        firstName: "Ramesh",
        email: "ramesh.test@example.com",
        role: "Farmer" as any,
        status: "active",
        farmerProfileCompleted: false,
        paymentStatus: "unpaid",
      } as any) as unknown as User,
    );

    // Step 1: new farmer, no location yet: sent to choose a supervisor
    let status: any = await supervisionsService.getMySupervisionStatus(farmerRecord.id);
    expect(status.state).toBe("no_supervisor");
    expect(status.locked).toBe(true);
    await expect(guard.canActivate(createMockContext(farmerRecord.id))).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    // Complete the profile
    const farmer: any = await users.findOne({ where: { id: farmerRecord.id } });
    farmer.farmerProfileCompleted = true;
    farmer.farmerProfile = {
      farmName: "Green Valley Farm",
      farmArea: 2,
      location: { villageTown: "Kurnool", district: "Kurnool", state: "Andhra Pradesh", pinCode: "518001" },
    };
    await users.save(farmer);

    await farmLocations.confirm(farmerRecord.id, {
      latitude: 15.8281,
      longitude: 78.0373,
      source: "MANUAL",
      villageTown: "Kurnool",
      district: "Kurnool",
      state: "Andhra Pradesh",
      pinCode: "518001",
    });

    // Step 2: no supervisor
    status = await supervisionsService.getMySupervisionStatus(farmerRecord.id);
    expect(status.state).toBe("no_supervisor");
    expect(status.locked).toBe(true);
    expect(status.showChooseBanner).toBe(true);
    await expect(guard.canActivate(createMockContext(farmerRecord.id))).rejects.toThrow(
      "Choose a supervisor near your farm to access this feature.",
    );

    // Step 3: discover and request
    const discovered = await supervisionsService.discoverSupervisors({});
    expect(discovered.length).toBeGreaterThan(0);
    const chosen: any = discovered.find((s: any) => s.id === supervisor.id);
    expect(chosen).toBeDefined();
    const chosenPlan = chosen.plans[0];

    const request = await supervisionsService.requestSupervision(farmerRecord.id, {
      supervisorId: chosen.id,
      planCode: chosenPlan.code,
    });
    expect(request.id).toBeDefined();
    expect(request.status).toBe("pending");

    status = await supervisionsService.getMySupervisionStatus(farmerRecord.id);
    expect(status.state).toBe("request_pending");
    expect(status.locked).toBe(true);
    await expect(guard.canActivate(createMockContext(farmerRecord.id))).rejects.toThrow(
      "Your supervisor request is pending approval.",
    );

    // Step 4: accept, still locked
    const accepted = await supervisionsService.respondSupervisionRequest(
      request.id,
      supervisor.id,
      { status: "accepted" },
    );
    expect(accepted.status).toBe("accepted");

    status = await supervisionsService.getMySupervisionStatus(farmerRecord.id);
    expect(status.state).toBe("payment_pending");
    expect(status.locked).toBe(true);
    expect(status.paymentStatus).toBe("unpaid");
    await expect(guard.canActivate(createMockContext(farmerRecord.id))).rejects.toThrow(
      "Your supervisor has accepted your request. Please complete the payment to unlock FarmOps features.",
    );

    // Step 5: initiate and confirm payment
    const paymentInit: any = await paymentsService.initiate(farmerRecord.id);
    expect(paymentInit.id).toBeDefined();
    expect(paymentInit.status).toBe("pending");
    expect(paymentInit.upiId).toBe("farmops@demo");

    const paymentConfirm: any = await paymentsService.confirm(
      paymentInit.id,
      farmerRecord.id,
    );
    expect(paymentConfirm.status).toBe("paid");
    const paidFarmer: any = await users.findOne({ where: { id: farmerRecord.id } });
    expect(paidFarmer.paymentStatus).toBe("paid");

    // Step 6: unlocked
    status = await supervisionsService.getMySupervisionStatus(farmerRecord.id);
    expect(status.state).toBe("unlocked");
    expect(status.locked).toBe(false);
    expect(status.paymentStatus).toBe("paid");
    expect(status.assignedSupervisor).toBeDefined();
    await expect(guard.canActivate(createMockContext(farmerRecord.id))).resolves.toBe(true);
  });
});
