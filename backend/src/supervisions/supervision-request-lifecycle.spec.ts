import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import { DataSource, Repository } from "typeorm";
import { SupervisionsService } from "./supervisions.service";
import { PlansService } from "../plans/plans.service";
import { User } from "../users/entities/user.entity";
import { Supervision } from "./entities/supervision.entity";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";
import { FarmLocation } from "../farm-weather/entities/farm-location.entity";
import { FarmLocationService } from "../farm-weather/farm-location.service";
import { UsersRepository } from "../users/users.repository";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

/**
 * Regression cover for the "farmer shows up under active Farmers before the
 * supervisor accepts" defect.
 *
 * Root cause: UsersRepository.findBySupervisor unioned every supervision row
 * for the supervisor regardless of status, so a freshly inserted `pending`
 * request immediately counted as an active relationship.
 *
 * These are PostgreSQL-backed integration tests: they exercise the real
 * repository query and the real accept/reject transaction, not a mock.
 */
describe("Supervision request lifecycle — active vs pending separation (database)", () => {
  let ds: DataSource;
  let users: Repository<User>;
  let supervisions: Repository<Supervision>;
  let usersRepository: UsersRepository;
  let supervisionsService: SupervisionsService;
  let farmLocations: FarmLocationService;

  const FARM = { latitude: 15.8281, longitude: 78.0373 };

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    users = ds.getRepository(User);
    supervisions = ds.getRepository(Supervision);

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
      endSessions: jest.fn(),
    };
    usersRepository = new UsersRepository(users, supervisions);
    supervisionsService = new SupervisionsService(
      supervisions,
      users,
      ds.getRepository(SupervisorVerification),
      plans,
      farmLocations,
      broadcast,
      ds,
      {
        create: jest.fn(async () => ({})),
        createForUsers: jest.fn(async () => []),
        createForRole: jest.fn(async () => []),
      } as any,
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
  });

  /** Creates an approved, verified supervisor with a nearby workplace. */
  async function makeSupervisor(label: string, offsetKm = 2) {
    const supervisor = await users.save(
      users.create({
        name: `Supervisor ${label}`,
        firstName: "Supervisor",
        email: `sup.${label}@example.test`,
        role: "Supervisor" as any,
        status: "VERIFIED",
        isVerified: true,
        approvedByAdmin: true,
        isActive: true,
        workplaceLatitude: String(
          (FARM.latitude + offsetKm / 111.32).toFixed(7),
        ),
        workplaceLongitude: String(FARM.longitude.toFixed(7)),
      } as any) as unknown as User,
    );
    return supervisor;
  }

  /** Creates a farmer with a confirmed farm location inside the radius. */
  async function makeFarmer(label: string) {
    const farmer = await users.save(
      users.create({
        name: `Farmer ${label}`,
        firstName: "Farmer",
        email: `farmer.${label}@example.test`,
        role: "Farmer" as any,
        status: "active",
        farmerProfileCompleted: true,
        farmerProfile: {
          farmArea: 2,
          location: {
            villageTown: "Kurnool",
            district: "Kurnool",
            state: "Andhra Pradesh",
            pinCode: "518001",
          },
        },
        paymentStatus: "unpaid",
      } as any) as unknown as User,
    );
    await farmLocations.confirm(farmer.id, {
      latitude: FARM.latitude,
      longitude: FARM.longitude,
      source: "MANUAL",
      villageTown: "Kurnool",
      district: "Kurnool",
      state: "Andhra Pradesh",
      pinCode: "518001",
    });
    return farmer;
  }

  async function activeFarmers(supervisorId: number) {
    return usersRepository.findBySupervisor(supervisorId);
  }

  async function submitRequest(farmerId: number, supervisorId: number) {
    return supervisionsService.requestSupervision(farmerId, {
      supervisorId,
      planCode: "standard",
      billingCycle: "monthly",
    });
  }

  // ---------------------------------------------------------------
  // 1 + 3. Submitting must not create a relationship or list the farmer
  // ---------------------------------------------------------------
  it("does not create an active assignment when a request is submitted", async () => {
    const supervisor = await makeSupervisor("a");
    const farmer = await makeFarmer("a");

    const request = await submitRequest(farmer.id, supervisor.id);
    expect(request.status).toBe("pending");

    const reloaded: any = await users.findOne({ where: { id: farmer.id } });
    expect(reloaded.assignedSupervisorId ?? null).toBeNull();
    expect(reloaded.activePlanId ?? null).toBeNull();
  });

  it("does not list the farmer as active while the request is pending", async () => {
    const supervisor = await makeSupervisor("b");
    const farmer = await makeFarmer("b");

    await submitRequest(farmer.id, supervisor.id);

    const active = await activeFarmers(supervisor.id);
    expect(active.map((f) => Number(f.id))).not.toContain(Number(farmer.id));
    expect(active).toHaveLength(0);
  });

  // ---------------------------------------------------------------
  // 2. Pending request IS visible as an incoming request
  // ---------------------------------------------------------------
  it("shows the pending request in the supervisor's incoming requests", async () => {
    const supervisor = await makeSupervisor("c");
    const farmer = await makeFarmer("c");

    const request = await submitRequest(farmer.id, supervisor.id);
    const incoming = await supervisionsService.getSupervisorSupervisions(
      supervisor.id,
    );

    const pending = incoming.supervisions.filter((s) => s.status === "pending");
    expect(pending).toHaveLength(1);
    expect(Number(pending[0].id)).toBe(Number(request.id));
    expect(Number(pending[0].farmerId)).toBe(Number(farmer.id));
  });

  // ---------------------------------------------------------------
  // 4 + 5. Accept creates exactly one active assignment
  // ---------------------------------------------------------------
  it("creates exactly one active assignment on acceptance", async () => {
    const supervisor = await makeSupervisor("d");
    const farmer = await makeFarmer("d");

    const request = await submitRequest(farmer.id, supervisor.id);
    await supervisionsService.respondSupervisionRequest(request.id, supervisor.id, {
      status: "accepted",
    } as any);

    const accepted = await supervisions.find({
      where: { farmerId: farmer.id, supervisorId: supervisor.id },
    });
    expect(accepted.filter((s) => s.status === "accepted")).toHaveLength(1);

    const reloaded: any = await users.findOne({ where: { id: farmer.id } });
    expect(Number(reloaded.assignedSupervisorId)).toBe(Number(supervisor.id));
  });

  it("lists the farmer as active only after acceptance", async () => {
    const supervisor = await makeSupervisor("e");
    const farmer = await makeFarmer("e");

    const request = await submitRequest(farmer.id, supervisor.id);

    // Before: not active.
    expect((await activeFarmers(supervisor.id)).map((f) => Number(f.id))).not.toContain(
      Number(farmer.id),
    );

    await supervisionsService.respondSupervisionRequest(request.id, supervisor.id, {
      status: "accepted",
    } as any);

    // After: active, exactly once.
    const active = await activeFarmers(supervisor.id);
    const matches = active.filter((f) => Number(f.id) === Number(farmer.id));
    expect(matches).toHaveLength(1);
  });

  // ---------------------------------------------------------------
  // 6. Rejection never creates an assignment
  // ---------------------------------------------------------------
  it("never creates an active assignment when the request is rejected", async () => {
    const supervisor = await makeSupervisor("f");
    const farmer = await makeFarmer("f");

    const request = await submitRequest(farmer.id, supervisor.id);
    await supervisionsService.respondSupervisionRequest(request.id, supervisor.id, {
      status: "rejected",
      rejectionReason: "No capacity for this crop this season.",
    } as any);

    const rejected = await supervisions.findOne({ where: { id: request.id } });
    expect(rejected?.status).toBe("rejected");

    const reloaded: any = await users.findOne({ where: { id: farmer.id } });
    expect(reloaded.assignedSupervisorId ?? null).toBeNull();

    const active = await activeFarmers(supervisor.id);
    expect(active.map((f) => Number(f.id))).not.toContain(Number(farmer.id));
  });

  it("keeps a rejected request in history while not listing the farmer", async () => {
    const supervisor = await makeSupervisor("g");
    const farmer = await makeFarmer("g");

    const request = await submitRequest(farmer.id, supervisor.id);
    await supervisionsService.respondSupervisionRequest(request.id, supervisor.id, {
      status: "rejected",
      rejectionReason: "Not eligible.",
    } as any);

    const history = await supervisionsService.getSupervisorSupervisions(
      supervisor.id,
    );
    const row = history.supervisions.find((s) => Number(s.id) === Number(request.id));
    expect(row).toBeDefined();
    expect(row?.status).toBe("rejected");
    expect((await activeFarmers(supervisor.id))).toHaveLength(0);
  });

  // ---------------------------------------------------------------
  // 7. Repeated acceptance is safe
  // ---------------------------------------------------------------
  it("refuses a second acceptance without creating a duplicate assignment", async () => {
    const supervisor = await makeSupervisor("h");
    const farmer = await makeFarmer("h");

    const request = await submitRequest(farmer.id, supervisor.id);
    await supervisionsService.respondSupervisionRequest(request.id, supervisor.id, {
      status: "accepted",
    } as any);

    await expect(
      supervisionsService.respondSupervisionRequest(request.id, supervisor.id, {
        status: "accepted",
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);

    const rows = await supervisions.find({
      where: { farmerId: farmer.id, supervisorId: supervisor.id },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("accepted");

    const active = await activeFarmers(supervisor.id);
    expect(
      active.filter((f) => Number(f.id) === Number(farmer.id)),
    ).toHaveLength(1);
  });

  it("refuses to reject a request that was already accepted", async () => {
    const supervisor = await makeSupervisor("i");
    const farmer = await makeFarmer("i");

    const request = await submitRequest(farmer.id, supervisor.id);
    await supervisionsService.respondSupervisionRequest(request.id, supervisor.id, {
      status: "accepted",
    } as any);

    await expect(
      supervisionsService.respondSupervisionRequest(request.id, supervisor.id, {
        status: "rejected",
        rejectionReason: "changed my mind",
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);

    // The accepted relationship must survive the failed attempt.
    const reloaded: any = await users.findOne({ where: { id: farmer.id } });
    expect(Number(reloaded.assignedSupervisorId)).toBe(Number(supervisor.id));
  });

  // ---------------------------------------------------------------
  // 8. Cross-supervisor authorization
  // ---------------------------------------------------------------
  it("refuses a supervisor acting on another supervisor's request", async () => {
    const owner = await makeSupervisor("j");
    const intruder = await makeSupervisor("k", 3);
    const farmer = await makeFarmer("j");

    const request = await submitRequest(farmer.id, owner.id);

    await expect(
      supervisionsService.respondSupervisionRequest(request.id, intruder.id, {
        status: "accepted",
      } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const row = await supervisions.findOne({ where: { id: request.id } });
    expect(row?.status).toBe("pending");
    expect((await activeFarmers(intruder.id))).toHaveLength(0);
  });

  // ---------------------------------------------------------------
  // 9. Refresh / re-login equivalence: the query is the source of truth
  // ---------------------------------------------------------------
  it("preserves the separation across repeated reads", async () => {
    const supervisor = await makeSupervisor("l");
    const pendingFarmer = await makeFarmer("l1");
    const acceptedFarmer = await makeFarmer("l2");

    const pendingRequest = await submitRequest(pendingFarmer.id, supervisor.id);
    const acceptedRequest = await submitRequest(acceptedFarmer.id, supervisor.id);
    await supervisionsService.respondSupervisionRequest(
      acceptedRequest.id,
      supervisor.id,
      { status: "accepted" } as any,
    );

    // Three consecutive reads — the equivalent of a refresh or a re-login.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const active = await activeFarmers(supervisor.id);
      const ids = active.map((f) => Number(f.id));
      expect(ids).toContain(Number(acceptedFarmer.id));
      expect(ids).not.toContain(Number(pendingFarmer.id));
      expect(active).toHaveLength(1);

      const incoming = await supervisionsService.getSupervisorSupervisions(
        supervisor.id,
      );
      const stillPending = incoming.supervisions.filter(
        (s) => s.status === "pending",
      );
      expect(stillPending).toHaveLength(1);
      expect(Number(stillPending[0].id)).toBe(Number(pendingRequest.id));
    }
  });

  // ---------------------------------------------------------------
  // 10. Other request states must never count as active
  // ---------------------------------------------------------------
  it("excludes cancelled, expired and changes_requested rows from the active list", async () => {
    const supervisor = await makeSupervisor("m");
    const farmer = await makeFarmer("m");

    for (const status of [
      "pending",
      "rejected",
      "cancelled",
      "expired",
      "changes_requested",
    ]) {
      await supervisions.save(
        supervisions.create({
          farmerId: farmer.id,
          farmerName: farmer.name,
          supervisorId: supervisor.id,
          supervisorName: supervisor.name,
          planCode: `plan_${status}`,
          status: status as any,
        } as any) as unknown as Supervision,
      );
    }

    const active = await activeFarmers(supervisor.id);
    expect(active).toHaveLength(0);
  });

  it("still counts a legacy accepted row that has no assignedSupervisorId", async () => {
    // A relationship that predates the assignment column must remain visible:
    // this is the compatibility half of the fix.
    const supervisor = await makeSupervisor("n");
    const farmer = await makeFarmer("n");

    await supervisions.save(
      supervisions.create({
        farmerId: farmer.id,
        farmerName: farmer.name,
        supervisorId: supervisor.id,
        supervisorName: supervisor.name,
        planCode: "legacy",
        status: "accepted" as any,
      } as any) as unknown as Supervision,
    );
    expect((await users.findOne({ where: { id: farmer.id } }))?.assignedSupervisorId ?? null).toBeNull();

    const active = await activeFarmers(supervisor.id);
    expect(active.map((f) => Number(f.id))).toContain(Number(farmer.id));
  });

  // ---------------------------------------------------------------
  // 11. One active supervision agreement per farmer
  //
  // The schema already enforces this (supervisions_accepted_farmer_uq). These
  // tests pin the API behaviour so the constraint surfaces as an actionable
  // conflict rather than a raw 500.
  // ---------------------------------------------------------------
  it("refuses a new supervision request while an accepted agreement exists", async () => {
    const first = await makeSupervisor("o1");
    const second = await makeSupervisor("o2", 3);
    const farmer = await makeFarmer("o");

    const accepted = await submitRequest(farmer.id, first.id);
    await supervisionsService.respondSupervisionRequest(accepted.id, first.id, {
      status: "accepted",
    } as any);

    await expect(submitRequest(farmer.id, second.id)).rejects.toBeInstanceOf(
      ConflictException,
    );

    const rows = await supervisions.find({ where: { farmerId: farmer.id } });
    expect(rows.filter((r) => r.status === "accepted")).toHaveLength(1);
    expect(rows.filter((r) => r.supervisorId === second.id)).toHaveLength(0);
  });

  it("refuses to accept a second agreement for the same farmer", async () => {
    const acceptedSupervisor = await makeSupervisor("p1");
    const pendingSupervisor = await makeSupervisor("p2", 3);
    const farmer = await makeFarmer("p");

    // An existing accepted row, then a pending request to a second supervisor.
    const existing = await submitRequest(farmer.id, acceptedSupervisor.id);
    await supervisionsService.respondSupervisionRequest(existing.id, acceptedSupervisor.id, {
      status: "accepted",
    } as any);

    const pending = await supervisions.save(
      supervisions.create({
        farmerId: farmer.id,
        farmerName: farmer.name,
        supervisorId: pendingSupervisor.id,
        supervisorName: pendingSupervisor.name,
        planCode: "standard",
        status: "pending" as any,
      } as any) as unknown as Supervision,
    );

    await expect(
      supervisionsService.respondSupervisionRequest(pending.id, pendingSupervisor.id, {
        status: "accepted",
      } as any),
    ).rejects.toBeInstanceOf(ConflictException);

    const reloaded = await supervisions.findOne({ where: { id: pending.id } });
    expect(reloaded?.status).toBe("pending");
    const stored: any = await users.findOne({ where: { id: farmer.id } });
    expect(Number(stored.assignedSupervisorId)).toBe(Number(acceptedSupervisor.id));
  });
});
