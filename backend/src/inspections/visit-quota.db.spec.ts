import { BadRequestException } from "@nestjs/common";
import { DataSource, Repository } from "typeorm";
import { InspectionRequest } from "./entities/inspection-request.entity";
import { InspectionRequestRepository } from "./inspection-request.repository";
import { InspectionRequestService } from "./inspection-request.service";
import { VisitQuotaService } from "./visit-quota.service";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { User } from "../users/entities/user.entity";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

/**
 * The farmer's plan decides how many farm visits they may book per Indian
 * calendar month. Standard = 1, Premium = 2, Advanced = 2 (matching each
 * plan's advertised visit frequency). Only accepted/completed requests count,
 * and the allowance resets on the 1st of the next month.
 */
describe("Monthly farm-visit allowance (database)", () => {
  let ds: DataSource;
  let users: Repository<User>;
  let requests: Repository<InspectionRequest>;
  let supervisions: Repository<Supervision>;
  let quotaService: VisitQuotaService;
  let requestService: InspectionRequestService;

  let farmer: User;
  let supervisor: User;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    users = ds.getRepository(User);
    requests = ds.getRepository(InspectionRequest);
    supervisions = ds.getRepository(Supervision);

    const broadcast = { notifyRole: jest.fn(), notifyUser: jest.fn() } as any;
    const notifications = { createForUsers: jest.fn() } as any;
    const usersService = {
      getUserById: async (id: number) => {
        const row = await users.findOne({ where: { id } });
        if (!row) throw new Error(`User #${id} not found`);
        return row;
      },
    } as any;
    quotaService = new VisitQuotaService(requests, supervisions);
    requestService = new InspectionRequestService(
      new InspectionRequestRepository(requests),
      broadcast,
      usersService,
      {} as any,
      notifications,
      quotaService,
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    supervisor = await users.save(
      users.create({
        name: "Quota Supervisor",
        email: "quota.sup@test.local",
        role: "Supervisor" as any,
        status: "VERIFIED",
        isVerified: true,
      } as any) as unknown as User,
    );
    farmer = await users.save(
      users.create({
        name: "Quota Farmer",
        email: "quota.farmer@test.local",
        role: "Farmer" as any,
        status: "active",
        assignedSupervisorId: supervisor.id,
      } as any) as unknown as User,
    );
  });

  /** An accepted supervision row: this is what gives the farmer a plan. */
  async function seedPlan(planCode: string, frequency: string, title = "Plan") {
    return supervisions.save(
      supervisions.create({
        farmerId: farmer.id,
        farmerName: farmer.name,
        supervisorId: supervisor.id,
        planCode,
        status: "accepted",
        planSnapshot: { title, frequency },
      } as any) as unknown as Supervision,
    );
  }

  /** A visit in a given status, raised at `createdAt`. */
  async function seedVisit(
    status: "pending" | "accepted" | "rejected" | "completed",
    createdAt: Date,
    farmName = `Field ${Math.random()}`,
  ) {
    return requests.save(
      requests.create({
        farmerId: farmer.id,
        farmerName: farmer.name,
        supervisorId: supervisor.id,
        requestType: "inspection",
        status,
        farmName,
        createdAt,
      } as any) as unknown as InspectionRequest,
    );
  }

  const atNoonIst = (year: number, month: number, day: number) =>
    // 12:00 IST = 06:30 UTC, comfortably inside the Indian calendar day.
    new Date(Date.UTC(year, month - 1, day, 6, 30));

  it.each([
    ["standard", 1],
    ["premium", 2],
    ["advanced", 2],
  ])("gives the %s plan %s visits per month", async (planCode, limit) => {
    await seedPlan(planCode, "Weekly advice & 1 monthly farm visit");
    const quota = await quotaService.getQuota(farmer.id, atNoonIst(2026, 11, 10));
    expect(quota.limit).toBe(limit);
    expect(quota.used).toBe(0);
    expect(quota.remaining).toBe(limit);
  });

  it("counts only accepted and completed visits this month", async () => {
    await seedPlan("advanced", "Weekly check-ins & 2 farm visits per month");
    const now = atNoonIst(2026, 11, 15);
    await seedVisit("accepted", atNoonIst(2026, 11, 2));
    await seedVisit("completed", atNoonIst(2026, 11, 5));
    // These must not consume the allowance.
    await seedVisit("pending", atNoonIst(2026, 11, 6));
    await seedVisit("rejected", atNoonIst(2026, 11, 7));
    // Last month's visit is outside this month's window.
    await seedVisit("accepted", atNoonIst(2026, 10, 20));

    const quota = await quotaService.getQuota(farmer.id, now);
    expect(quota.used).toBe(2);
    expect(quota.remaining).toBe(0);
  });

  it("refuses a new request once the month's visits are booked", async () => {
    await seedPlan("standard", "Weekly advice & 1 monthly farm visit");
    const thisMonth = new Date();
    await seedVisit("accepted", thisMonth);

    await expect(
      requestService.create(
        { requestType: "inspection", farmName: "New Field" } as any,
        farmer.id,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("refuses an accept that would overrun the month's allowance", async () => {
    await seedPlan("standard", "Weekly advice & 1 monthly farm visit");
    // The plan's single visit is already booked this month...
    await seedVisit("accepted", new Date());
    // ...so a request raised earlier this month cannot also be accepted.
    const pending = await seedVisit("pending", new Date());

    await expect(
      requestService.respond(
        pending.id,
        { status: "accepted" as any } as any,
        supervisor.id,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    const stored = await requests.findOneByOrFail({ id: pending.id });
    expect(stored.status).toBe("pending");
  });

  it("allows a request again when the calendar month changes", async () => {
    await seedPlan("standard", "Weekly advice & 1 monthly farm visit");
    // Last month used up its single visit...
    const lastMonth = new Date();
    lastMonth.setUTCMonth(lastMonth.getUTCMonth() - 1);
    await seedVisit("accepted", lastMonth);

    // ...so this month starts fresh and the request goes through.
    const created = await requestService.create(
      { requestType: "inspection", farmName: "Fresh Field" } as any,
      farmer.id,
    );
    expect(created.id).toBeDefined();
  });

  it("does not block a farmer whose plan cannot be resolved", async () => {
    // No accepted supervision: nothing to measure the visits against.
    const created = await requestService.create(
      { requestType: "inspection", farmName: "Unsupervised Field" } as any,
      farmer.id,
    );
    expect(created.id).toBeDefined();
  });

  it("reports the month and the reset date on the 1st", async () => {
    await seedPlan("premium", "Bi-weekly visits & daily messaging support");
    const quota = await quotaService.getQuota(
      farmer.id,
      atNoonIst(2026, 11, 20),
    );
    expect(quota.month).toBe("2026-11");
    expect(quota.resetsOn).toBe("2026-12-01");
  });

  it("buckets a late-evening IST request into the Indian month", async () => {
    await seedPlan("standard", "Weekly advice & 1 monthly farm visit");
    // 2026-11-01 00:30 IST is 2026-10-31 19:00 UTC: still November in India.
    await seedVisit("accepted", new Date(Date.UTC(2026, 9, 31, 19, 0)));
    const quota = await quotaService.getQuota(
      farmer.id,
      atNoonIst(2026, 11, 15),
    );
    expect(quota.used).toBe(1);
  });
});
