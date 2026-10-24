import { DataSource, Repository } from "typeorm";
import { User } from "../users/entities/user.entity";
import { Attendance } from "../attendance/entities/attendance.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { WorkerPayment } from "../worker-payments/entities/worker-payment.entity";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("PostgreSQL schema constraints (database)", () => {
  let ds: DataSource;
  let users: Repository<User>;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    users = ds.getRepository(User);
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
  });

  async function makeUser(role: string, email: string, phone?: string) {
    return users.save(
      users.create({
        name: `${role} ${email}`,
        firstName: role,
        email,
        phone,
        role: role as any,
        status: "active",
      } as any) as unknown as User,
    );
  }

  it("has the partial/expression indexes and foreign keys required by the business rules", async () => {
    const indexes = await ds.query(
      `SELECT indexname FROM pg_indexes WHERE schemaname='public'`,
    );
    const names = indexes.map((r: any) => r.indexname);
    expect(names).toEqual(
      expect.arrayContaining([
        "users_email_lower_uq",
        "users_phone_uq",
        "attendance_active_session_uq",
        "worker_payments_period_uq",
        "supervisions_accepted_farmer_uq",
        "worker_farmer_requests_active_uq",
      ]),
    );

    const constraints = await ds.query(
      `SELECT conname FROM pg_constraint WHERE contype='f'`,
    );
    const fkNames = constraints.map((r: any) => r.conname);
    expect(fkNames).toEqual(
      expect.arrayContaining([
        "FK_users_assigned_supervisor",
        "FK_attendance_user",
        "FK_worker_payments_worker",
        "FK_supervisions_farmer",
        "FK_payments_farmer",
      ]),
    );
  });

  it("enforces case-insensitive unique emails", async () => {
    await makeUser("Farmer", "Case@Test.Example");
    await expect(
      makeUser("Worker", "case@test.example"),
    ).rejects.toMatchObject({ driverError: { code: "23505" } });
  });

  it("allows only one active attendance session per worker and date", async () => {
    const farmer = await makeUser("Farmer", "att.farmer@test.local");
    const worker = await makeUser("Worker", "att.worker@test.local");
    const repo = ds.getRepository(Attendance);
    const base = {
      userId: worker.id,
      farmerId: farmer.id,
      date: "2026-10-20",
      status: "pending_checkin" as const,
      hoursWorked: 0,
    };
    await repo.save(repo.create(base as any));
    await expect(repo.save(repo.create(base as any))).rejects.toMatchObject({
      driverError: { code: "23505" },
    });
  });

  it("allows only one accepted supervision per farmer", async () => {
    const farmer = await makeUser("Farmer", "sup.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "sup.sup@test.local");
    const otherSupervisor = await makeUser(
      "Supervisor",
      "sup.sup2@test.local",
    );
    const repo = ds.getRepository(Supervision);
    await repo.save(
      repo.create({
        farmerId: farmer.id,
        supervisorId: supervisor.id,
        status: "accepted",
      } as any),
    );
    await expect(
      repo.save(
        repo.create({
          farmerId: farmer.id,
          supervisorId: otherSupervisor.id,
          status: "accepted",
        } as any),
      ),
    ).rejects.toMatchObject({ driverError: { code: "23505" } });
  });

  it("allows only one pending/paid payment per worker and period", async () => {
    const farmer = await makeUser("Farmer", "pay.farmer@test.local");
    const worker = await makeUser("Worker", "pay.worker@test.local");
    const repo = ds.getRepository(WorkerPayment);
    const base = {
      farmerId: farmer.id,
      workerId: worker.id,
      periodStart: "2026-10-20",
      periodEnd: "2026-10-21",
      wageRate: 500,
      eligibleDays: 2,
      totalHoursWorked: 16,
      calculatedAmount: 1000,
      status: "pending" as const,
    };
    await repo.save(repo.create(base as any));
    await expect(repo.save(repo.create(base as any))).rejects.toMatchObject({
      driverError: { code: "23505" },
    });
  });

  it("rejects orphan references through foreign keys", async () => {
    const repo = ds.getRepository(Attendance);
    await expect(
      repo.save(
        repo.create({
          userId: 999999,
          date: "2026-10-20",
          status: "pending_checkin",
          hoursWorked: 0,
        } as any),
      ),
    ).rejects.toMatchObject({ driverError: { code: "23503" } });
  });
});
