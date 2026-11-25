import { DataSource, Repository } from "typeorm";
import { PaymentsService } from "./payments.service";
import { SupervisionsService } from "../supervisions/supervisions.service";
import { PlansService } from "../plans/plans.service";
import { User } from "../users/entities/user.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { Payment } from "./entities/payment.entity";
import { Crop } from "../crops/entities/crop.entity";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";
import { FarmLocation } from "../farm-weather/entities/farm-location.entity";
import { FarmLocationService } from "../farm-weather/farm-location.service";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("Payment Distribution & Transaction Tracking Flow (database)", () => {
  let ds: DataSource;
  let users: Repository<User>;
  let supervisions: Repository<Supervision>;
  let farmLocations: FarmLocationService;
  let paymentsService: PaymentsService;
  let supervisionsService: SupervisionsService;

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
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
  });

  it("splits 10% to the organization and 90% to the supervisor through initiation, confirmation, and admin tracking", async () => {
    const supervisor = await users.save(
      users.create({
        name: "Supervisor Sharma",
        firstName: "Supervisor",
        email: "sharma@farmops.com",
        role: "Supervisor" as any,
        status: "VERIFIED",
        workplaceLatitude: "15.8500000",
        workplaceLongitude: "78.0500000",
        approvedByAdmin: true,
        isVerified: true,
      } as any) as unknown as User,
    );
    const farmer = await users.save(
      users.create({
        name: "Kiran Farmer",
        firstName: "Kiran",
        email: "kiran@example.com",
        phone: "9988776655",
        role: "Farmer" as any,
        status: "active",
        farmerProfileCompleted: true,
        farmerProfile: { farmArea: 2, location: { villageTown: "Kurnool", district: "Kurnool", state: "Andhra Pradesh", pinCode: "518001" } },
        paymentStatus: "unpaid",
      } as any) as unknown as User,
    );

    // A farmer who has not given a farm location cannot request a supervisor.
    await users.update(farmer.id, { farmerProfile: { farmArea: 2 } } as any);
    await expect(
      supervisionsService.requestSupervision(farmer.id, {
        supervisorId: supervisor.id,
        planCode: "standard",
        billingCycle: "monthly",
      }),
    ).rejects.toThrow("Add your farm location before requesting a supervisor.");
    await users.update(farmer.id, { farmerProfile: { farmArea: 2, location: { villageTown: "Kurnool", district: "Kurnool", state: "Andhra Pradesh", pinCode: "518001" } } } as any);

    // Confirm the farm position: discovery and selection both measure from it.
    await farmLocations.confirm(farmer.id, {
      latitude: 15.8281,
      longitude: 78.0373,
      source: "MANUAL",
      villageTown: "Kurnool",
      district: "Kurnool",
      state: "Andhra Pradesh",
      pinCode: "518001",
    });

    const request = await supervisionsService.requestSupervision(farmer.id, {
      supervisorId: supervisor.id,
      planCode: "standard",
      billingCycle: "monthly",
    });
    expect(request.id).toBeDefined();

    await supervisionsService.respondSupervisionRequest(request.id, supervisor.id, {
      status: "accepted",
    });

    const payment: any = await paymentsService.initiate(farmer.id);
    expect(payment.id).toBeDefined();
    expect(payment.status).toBe("pending");
    expect(payment.amount).toBe(2500);
    expect(payment.grossAmount).toBe(2500);
    expect(payment.organizationAmount).toBe(250);
    expect(payment.organizationDeduction).toBe(250);
    expect(payment.supervisorAmount).toBe(2250);
    expect(payment.txnId).toMatch(/^FARMOPS-/);

    const confirmed: any = await paymentsService.confirm(payment.id, farmer.id);
    expect(confirmed.status).toBe("paid");
    expect(confirmed.paidAt).toBeDefined();
    expect(confirmed.grossAmount).toBe(2500);
    expect(confirmed.organizationAmount).toBe(250);
    expect(confirmed.supervisorAmount).toBe(2250);

    const supervisorFarmers =
      await paymentsService.getSupervisorConnectedFarmers(supervisor.id);
    expect(supervisorFarmers.length).toBeGreaterThan(0);
    const connectedFarmer = supervisorFarmers.find(
      (f: any) => f.farmerId === farmer.id,
    );
    expect(connectedFarmer).toBeDefined();
    expect(connectedFarmer.farmerName).toBe("Kiran Farmer");
    expect(connectedFarmer.paymentStatus).toBe("paid");
    expect(connectedFarmer.grossAmount).toBe(2500);
    expect(connectedFarmer.supervisorAmount).toBe(2250);
    expect(connectedFarmer.organizationAmount).toBe(250);
    expect(connectedFarmer.txnId).toBe(payment.txnId);

    const allTransactions = await paymentsService.getAllTransactions();
    const adminTxn: any = allTransactions.find(
      (t: any) => t.txnId === payment.txnId,
    );
    expect(adminTxn).toBeDefined();
    expect(adminTxn.farmerName).toBe("Kiran Farmer");
    expect(adminTxn.supervisorName).toBe("Supervisor Sharma");
    expect(adminTxn.grossAmount).toBe(2500);
    expect(adminTxn.organizationAmount).toBe(250);
    expect(adminTxn.supervisorAmount).toBe(2250);
    expect(adminTxn.status).toBe("paid");

    const txnDetails: any = await paymentsService.getTransactionById(
      payment.txnId,
    );
    expect(txnDetails.id).toBe(payment.id);
    expect(txnDetails.txnId).toBe(payment.txnId);
    expect(txnDetails.grossAmount).toBe(2500);
    expect(txnDetails.organizationAmount).toBe(250);
    expect(txnDetails.supervisorAmount).toBe(2250);
  });
});
