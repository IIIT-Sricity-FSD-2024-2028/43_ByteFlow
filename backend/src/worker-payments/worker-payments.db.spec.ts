import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { DataSource, Repository } from "typeorm";
import { WorkerPaymentsService } from "./worker-payments.service";
import { WorkerPaymentsRepository } from "./worker-payments.repository";
import { WorkerPayment, WorkerPaymentStatus } from "./entities/worker-payment.entity";
import { User } from "../users/entities/user.entity";
import { Wage } from "../wages/entities/wage.entity";
import { Attendance } from "../attendance/entities/attendance.entity";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";
import { TaskTip } from "../tasks/entities/task-tip.entity";
import { Task, TaskWorker } from "../tasks/entities/task.entity";

describe("WorkerPaymentsService (database)", () => {
  let ds: DataSource;
  let users: Repository<User>;
  let attendance: Repository<Attendance>;
  let paymentsRepo: WorkerPaymentsRepository;
  let service: WorkerPaymentsService;
  let notifications: { createForUsers: jest.Mock };
  let farmer: User;
  let worker: User;
  let otherFarmer: User;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    users = ds.getRepository(User);
    attendance = ds.getRepository(Attendance);
    paymentsRepo = new WorkerPaymentsRepository(ds.getRepository(WorkerPayment));
    notifications = { createForUsers: jest.fn(async () => []) };
    service = new WorkerPaymentsService(
      paymentsRepo,
      { notifyRole: jest.fn(), notifyUser: jest.fn() } as any,
      { wageSlip: jest.fn() } as any,
      users,
      ds.getRepository(Wage),
      attendance,
      { create: jest.fn(async () => ({})), createForUsers: notifications.createForUsers, createForRole: jest.fn(async () => []) } as any,
      ds.getRepository(TaskTip),
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    notifications.createForUsers.mockClear();
    farmer = await users.save(
      users.create({
        name: "Farmer One",
        firstName: "Farmer",
        email: "farmer.one@pay.test",
        role: "Farmer" as any,
        status: "active",
      } as any) as unknown as User,
    );
    otherFarmer = await users.save(
      users.create({
        name: "Farmer Two",
        firstName: "Farmer",
        email: "farmer.two@pay.test",
        role: "Farmer" as any,
        status: "active",
      } as any) as unknown as User,
    );
    worker = await users.save(
      users.create({
        name: "Worker One",
        firstName: "Worker",
        email: "worker.one@pay.test",
        role: "Worker" as any,
        status: "active",
        assignedFarmerId: farmer.id,
        createdBy: farmer.id,
        dailyWageRate: 600,
      } as any) as unknown as User,
    );

    for (const date of ["2026-10-20", "2026-10-21"]) {
      await attendance.save(
        attendance.create({
          userId: worker.id,
          farmerId: farmer.id,
          date,
          checkIn: "09:00",
          checkOut: "17:00",
          status: "approved",
          hoursWorked: 8,
        } as any),
      );
    }
  });

  async function addCompletedTask(duration = "8 hours", status = "completed") {
    const task = await ds.getRepository(Task).save({
      title: "Weed vegetable beds",
      status,
      priority: "medium",
      duration,
      currentWorkers: 1,
      acceptanceStatus: "accepted",
      totalWorkers: 1,
      createdBy: farmer.id,
      completionReport: status === "completed"
        ? { submittedBy: worker.id, submittedAt: "2026-10-20T10:00:00.000Z", reviewedBy: farmer.id, reviewedAt: "2026-10-20T12:00:00.000Z", decision: "approved" }
        : null,
    } as any);
    await ds.getRepository(TaskWorker).save({ taskId: task.id, workerId: worker.id });
    return task;
  }

  it("weights completed task estimates at 90% and excess attendance hours at 10%", async () => {
    await addCompletedTask();
    const result = await service.calculatePayment(
      { workerId: worker.id, periodStart: "2026-10-20", periodEnd: "2026-10-21" },
      farmer.id,
    );
    expect(result.wageRate).toBe(600);
    expect(result.eligibleDays).toBe(2);
    expect(result.totalHoursWorked).toBe(16);
    expect(result.completedTaskCount).toBe(1);
    expect(result.estimatedTaskHours).toBe(8);
    expect(result.otherHoursWorked).toBe(8);
    expect(result.taskHoursAmount).toBe(540);
    expect(result.otherHoursAmount).toBe(60);
    expect(result.calculatedAmount).toBe(600);
  });

  it("does not pay attendance hours when there is no completed task", async () => {
    const result = await service.calculatePayment(
      { workerId: worker.id, periodStart: "2026-10-20", periodEnd: "2026-10-21" },
      farmer.id,
    );
    expect(result.totalHoursWorked).toBe(16);
    expect(result.completedTaskCount).toBe(0);
    expect(result.calculatedAmount).toBe(0);

    await expect(
      service.createPayment(
        { workerId: worker.id, periodStart: "2026-10-20", periodEnd: "2026-10-21" },
        farmer.id,
      ),
    ).rejects.toThrow("Worker has no completed, unpaid tasks with payable hours.");
  });

  it("persists the computed rate and days, then confirms exactly once", async () => {
    await addCompletedTask();
    const created = await service.createPayment(
      { workerId: worker.id, periodStart: "2026-10-20", periodEnd: "2026-10-21" },
      farmer.id,
    );
    expect(created.wageRate).toBe(600);
    expect(created.eligibleDays).toBe(2);
    expect(created.calculatedAmount).toBe(600);
    expect(created.attendanceDetails.taskIds).toHaveLength(1);
    expect(notifications.createForUsers).toHaveBeenCalledWith(
      [worker.id],
      expect.objectContaining({
        type: "wage_payment_created",
        body: expect.stringContaining("2026-10-20 to 2026-10-21"),
      }),
    );

    const stored = await paymentsRepo.findById(created.id);
    expect(Number(stored?.wageRate)).toBe(600);
    expect(Number(stored?.eligibleDays)).toBe(2);

    const paid = await service.confirmPayment(
      created.id,
      { paymentMethod: "cash", transactionRef: "TEST-REF" } as any,
      farmer.id,
    );
    expect(paid.status).toBe(WorkerPaymentStatus.PAID);
    expect(paid.paymentDate).toBeTruthy();
    expect(notifications.createForUsers).toHaveBeenCalledWith(
      [worker.id],
      expect.objectContaining({
        type: "wage_payment_paid",
        body: expect.stringContaining("₹600"),
        link: "/worker/wages",
      }),
    );

    await expect(
      service.confirmPayment(created.id, {} as any, farmer.id),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects a duplicate pending/paid payment for the same worker and period", async () => {
    await addCompletedTask();
    await service.createPayment(
      { workerId: worker.id, periodStart: "2026-10-20", periodEnd: "2026-10-21" },
      farmer.id,
    );
    await expect(
      service.createPayment(
        { workerId: worker.id, periodStart: "2026-10-20", periodEnd: "2026-10-21" },
        farmer.id,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects calculation for a worker assigned to another farmer", async () => {
    await expect(
      service.calculatePayment(
        { workerId: worker.id, periodStart: "2026-10-20", periodEnd: "2026-10-21" },
        otherFarmer.id,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("rejects calculation when no positive wage rate is configured", async () => {
    worker.dailyWageRate = null as any;
    await users.save(worker);

    await expect(
      service.calculatePayment(
        { workerId: worker.id, periodStart: "2026-10-20", periodEnd: "2026-10-21" },
        farmer.id,
      ),
    ).rejects.toThrow("No valid wage rate is configured for this worker");
  });

  it("rejects payment confirmation by another farmer", async () => {
    await addCompletedTask();
    const created = await service.createPayment(
      { workerId: worker.id, periodStart: "2026-10-20", periodEnd: "2026-10-21" },
      farmer.id,
    );
    await expect(
      service.confirmPayment(created.id, {} as any, otherFarmer.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
