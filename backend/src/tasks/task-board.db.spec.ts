import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { DataSource, Repository } from "typeorm";
import { Attendance } from "../attendance/entities/attendance.entity";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";
import { User } from "../users/entities/user.entity";
import { Wage } from "../wages/entities/wage.entity";
import { WorkerPayment, WorkerPaymentStatus } from "../worker-payments/entities/worker-payment.entity";
import { WorkerPaymentsRepository } from "../worker-payments/worker-payments.repository";
import { WorkerPaymentsService } from "../worker-payments/worker-payments.service";
import { TaskTip } from "./entities/task-tip.entity";
import { Task, TaskWorker } from "./entities/task.entity";
import { TaskBoardService } from "./task-board.service";
import { TasksRepository } from "./tasks.repository";
import { TasksService } from "./tasks.service";
import { InspectionRequest } from "../inspections/entities/inspection-request.entity";
import { UserRole } from "../common/enums/role.enum";
import { TaskStatus } from "../common/enums/task-status.enum";
import { Crop } from "../crops/entities/crop.entity";
import { CropPlan, CropPlanVersion, FarmPlot } from "../crop-planning/entities/plan.entities";

describe("Task board (database)", () => {
  let ds: DataSource;
  let users: Repository<User>;
  let board: TaskBoardService;
  let payments: WorkerPaymentsService;
  const gateway = { notifyUser: jest.fn(), broadcastTaskChange: jest.fn(), notifyRole: jest.fn() };
  const notifications = { createForUsers: jest.fn(async () => []) };
  let farmer: User;
  let workers: User[];
  let outsider: User;
  const today = () => new Date().toISOString().slice(0, 10);
  /** Today's check-in (not checked out), as the attendance page records it. */
  const checkIn = (w: User, extra = {}) =>
    ds.getRepository(Attendance).save({
      userId: w.id, farmerId: (w as any).assignedFarmerId, date: today(), checkIn: "08:00", status: "present", hoursWorked: 0, ...extra,
    } as any);

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    users = ds.getRepository(User);
    board = new TaskBoardService(ds, ds.getRepository(Task), ds.getRepository(TaskTip), users, gateway as any, notifications as any);
    payments = new WorkerPaymentsService(
      new WorkerPaymentsRepository(ds.getRepository(WorkerPayment)),
      gateway as any,
      { wageSlip: jest.fn() } as any,
      users,
      ds.getRepository(Wage),
      ds.getRepository(Attendance),
      notifications as any,
      ds.getRepository(TaskTip),
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    jest.clearAllMocks();
    const add = (name: string, role: string, extra = {}) =>
      users.save(users.create({ name, firstName: name, email: `${name.replace(/\s/g, ".")}@board.test`, role, status: "active", ...extra } as any) as unknown as User);
    farmer = await add("Farmer A", "Farmer");
    const otherFarmer = await add("Farmer B", "Farmer");
    workers = [];
    for (let i = 1; i <= 3; i++) workers.push(await add(`Worker ${i}`, "Worker", { assignedFarmerId: farmer.id, dailyWageRate: 600 }));
    outsider = await add("Worker X", "Worker", { assignedFarmerId: otherFarmer.id, dailyWageRate: 600 });
    // Workers 1 and 2 are on duty today; worker 3 has not checked in.
    await checkIn(workers[0]);
    await checkIn(workers[1], { status: "pending_checkin" });
    await checkIn(outsider);
  });

  /** The farmer creates a task (as Create Task does, with no worker), then announces it. */
  const createTask = (extra = {}) =>
    ds.getRepository(Task).save({
      title: "Weed the north field", priority: "high", deadline: "2099-01-01", status: "pending", createdBy: farmer.id, ...extra,
    } as any) as Promise<Task>;
  const announce = async () => board.announce(farmer.id, (await createTask()).id);
  const markTaskCompleted = (taskId: number, duration?: string) =>
    ds.getRepository(Task).update(taskId, {
      status: TaskStatus.COMPLETED,
      ...(duration ? { duration } : {}),
      completionReport: {
        decision: "approved",
        reviewedAt: new Date().toISOString(),
      },
    } as any);

  it("announces a task to the farmer's checked-in workers, and only them", async () => {
    const card = await announce();
    expect(card).toMatchObject({ title: "Weed the north field", claimedBy: null, announcedTo: 2 });
    const notified = gateway.notifyUser.mock.calls.filter(([, event]) => event === "task-board:announced").map(([id]) => id);
    expect(notified.sort()).toEqual([workers[0].id, workers[1].id].sort());
    expect(notifications.createForUsers).toHaveBeenCalledWith([workers[0].id, workers[1].id], expect.objectContaining({ type: "task_announced" }));
    expect(await board.workerBoard(workers[0].id)).toMatchObject({ checkedIn: true, open: [expect.objectContaining({ id: card.id })] });
    // Not checked in: the board stays empty until they check in.
    expect(await board.workerBoard(workers[2].id)).toMatchObject({ checkedIn: false, open: [] });
    await checkIn(workers[2]);
    expect((await board.workerBoard(workers[2].id)).open.map((t) => t.id)).toEqual([card.id]);
    expect((await board.workerBoard(outsider.id)).open).toEqual([]);
  });

  it("moves overdue pending and in-progress tasks to unfinished, but preserves submitted work", async () => {
    const yesterday = new Date(`${today()}T00:00:00Z`);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const pastDeadline = yesterday.toISOString().slice(0, 10);
    const overduePending = await createTask({ deadline: pastDeadline });
    const overdueProgress = await createTask({ deadline: pastDeadline, status: "in-progress" });
    const submitted = await createTask({ deadline: pastDeadline, status: "pending-review" });
    const dueToday = await createTask({ deadline: today(), status: "in-progress" });
    const noDeadline = await createTask({ deadline: "", status: "pending" });

    const repository = new TasksRepository(
      ds.getRepository(Task),
      ds.getRepository(TaskWorker),
      ds.getRepository(InspectionRequest),
    );
    const changed = await repository.markOverdueTasksUnfinished(today());

    expect(changed.map((task) => task.id).sort()).toEqual([overduePending.id, overdueProgress.id].sort());
    expect((await ds.getRepository(Task).findOneByOrFail({ id: overduePending.id })).status)
      .toBe(TaskStatus.UNFINISHED);
    expect((await ds.getRepository(Task).findOneByOrFail({ id: overdueProgress.id })).status)
      .toBe(TaskStatus.UNFINISHED);
    expect((await ds.getRepository(Task).findOneByOrFail({ id: submitted.id })).status)
      .toBe(TaskStatus.PENDING_REVIEW);
    expect((await ds.getRepository(Task).findOneByOrFail({ id: dueToday.id })).status)
      .toBe(TaskStatus.IN_PROGRESS);
    expect((await ds.getRepository(Task).findOneByOrFail({ id: noDeadline.id })).status)
      .toBe(TaskStatus.PENDING);
  });

  it("accepts a 100% task for inspection on its due date", async () => {
    const task = await createTask({
      deadline: today(),
      status: TaskStatus.IN_PROGRESS,
      progress: 100,
    });
    await ds.getRepository(TaskWorker).insert({ taskId: task.id, workerId: workers[0].id });
    const service = new TasksService(
      new TasksRepository(
        ds.getRepository(Task),
        ds.getRepository(TaskWorker),
        ds.getRepository(InspectionRequest),
      ),
      gateway as any,
      notifications as any,
      users,
    );

    await expect(service.submitForReview(task.id, workers[0].id, {}))
      .resolves.toMatchObject({ status: TaskStatus.PENDING_REVIEW, progress: 100 });
  });

  it("needs at least one checked-in worker to announce", async () => {
    await ds.getRepository(Attendance).update({ farmerId: farmer.id } as any, { checkOut: "16:00", status: "pending_checkout" } as any);
    const task = await createTask();
    await expect(board.announce(farmer.id, task.id)).rejects.toThrow(/At least one worker must be checked in/);
    const board1 = await board.farmerBoard(farmer.id);
    expect(board1.checkedInWorkers).toEqual([]);
  });

  it("lets only a checked-in worker take a task", async () => {
    const card = await announce();
    await expect(board.claim(workers[2].id, card.id)).rejects.toThrow(/Check in first/);
    await expect(board.claim(workers[1].id, card.id)).resolves.toMatchObject({ claimedBy: workers[1].id });
  });

  it("announces only the farmer's own pending, unassigned task, and only once", async () => {
    const lonely = await users.save(users.create({ name: "Lonely", email: "lonely@board.test", role: "Farmer", status: "active" } as any) as unknown as User);
    const lonelyTask = await ds.getRepository(Task).save({ title: "Anything", status: "pending", createdBy: lonely.id } as any);
    await expect(board.announce(lonely.id, lonelyTask.id)).rejects.toThrow(/no workers/);

    const task = await createTask();
    await expect(board.announce(lonely.id, task.id)).rejects.toThrow(/no workers/);
    await board.announce(farmer.id, task.id);
    await expect(board.announce(farmer.id, task.id)).rejects.toBeInstanceOf(ConflictException);

    const assigned = await createTask({ title: "Assigned already" });
    await ds.getRepository(TaskWorker).insert({ taskId: assigned.id, workerId: workers[0].id });
    await expect(board.announce(farmer.id, assigned.id)).rejects.toThrow(/already assigned/);

    const done = await createTask({ title: "Done", status: "completed" });
    await expect(board.announce(farmer.id, done.id)).rejects.toThrow(/Only a pending task/);
    await expect(board.announce(farmer.id, 99999)).rejects.toBeInstanceOf(NotFoundException);
  });

  it("gives the task to the first worker only", async () => {
    const card = await announce();
    const taken = await board.claim(workers[0].id, card.id);
    expect(taken).toMatchObject({ claimedBy: workers[0].id, claimedByName: "Worker 1" });
    await expect(board.claim(workers[1].id, card.id)).rejects.toBeInstanceOf(ConflictException);
    await expect(board.claim(workers[1].id, card.id)).rejects.toThrow(/Another worker took this task first/);
    await expect(board.claim(workers[0].id, card.id)).rejects.toThrow(/already took/);
    await expect(board.claim(outsider.id, card.id)).rejects.toBeInstanceOf(NotFoundException);

    // It leaves everyone's board and shows as theirs for the winner.
    expect((await board.workerBoard(workers[1].id)).open).toEqual([]);
    expect((await board.workerBoard(workers[0].id)).mine.map((t) => t.id)).toEqual([card.id]);
    expect(await ds.getRepository(TaskWorker).findBy({ taskId: card.id })).toEqual([{ taskId: card.id, workerId: workers[0].id }]);
    const claimedEvents = gateway.notifyUser.mock.calls.filter(([, event]) => event === "task-board:claimed");
    expect(claimedEvents.map(([id]) => id)).toEqual(expect.arrayContaining([...workers.map((w) => w.id), farmer.id]));
  });

  it("lets exactly one of several simultaneous claims win", async () => {
    const card = await announce();
    await checkIn(workers[2]);
    const results = await Promise.allSettled(workers.map((w) => board.claim(w.id, card.id)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(2);
    expect(await ds.getRepository(TaskWorker).countBy({ taskId: card.id })).toBe(1);
  });

  it("allows a tip from ₹0 to ₹5000 on an announced task, before anyone takes it", async () => {
    const plain = await createTask({ title: "Not announced" });
    await expect(board.setTip(farmer.id, plain.id, 100)).rejects.toThrow(/Announce the task first/);

    const card = await announce();
    const open = await board.setTip(farmer.id, card.id, 300);
    expect(open.tip).toEqual({ amount: 300, paid: false, paymentId: null });
    expect((await ds.getRepository(TaskTip).findOneByOrFail({ taskId: card.id })).workerId).toBeNull();
    // Workers see the tip on the open task, and it goes to whoever takes it.
    expect((await board.workerBoard(workers[0].id)).open[0].tip?.amount).toBe(300);
    const taken = await board.claim(workers[1].id, card.id);
    expect(taken.tip?.amount).toBe(300);
    expect((await ds.getRepository(TaskTip).findOneByOrFail({ taskId: card.id })).workerId).toBe(workers[1].id);
    await expect(board.setTip(farmer.id, card.id, 5000.01)).rejects.toBeInstanceOf(BadRequestException);
    await expect(board.setTip(farmer.id, card.id, -1)).rejects.toBeInstanceOf(BadRequestException);
    await expect(board.setTip(9999, card.id, 100)).rejects.toBeInstanceOf(NotFoundException);

    expect((await board.setTip(farmer.id, card.id, 5000)).tip).toEqual({ amount: 5000, paid: false, paymentId: null });
    expect((await board.setTip(farmer.id, card.id, 250)).tip?.amount).toBe(250);
    expect(await ds.getRepository(TaskTip).countBy({ taskId: card.id })).toBe(1);
    expect(notifications.createForUsers).toHaveBeenCalledWith([workers[1].id], expect.objectContaining({ type: "task_tip" }));
    expect((await board.setTip(farmer.id, card.id, 0)).tip).toBeNull();
    expect(await ds.getRepository(TaskTip).countBy({ taskId: card.id })).toBe(0);
  });

  it("adds the tip to the worker's next wage payment once", async () => {
    const worker = workers[0];
    await ds.getRepository(Attendance).save({
      userId: worker.id, farmerId: farmer.id, date: "2026-10-20", checkIn: "09:00", checkOut: "17:00", status: "approved", hoursWorked: 8,
    } as any);
    const card = await announce();
    await board.claim(worker.id, card.id);
    await board.setTip(farmer.id, card.id, 250);

    const beforeCompletion = await payments.calculatePayment(
      { workerId: worker.id },
      farmer.id,
    );
    expect(beforeCompletion).toMatchObject({
      completedTaskCount: 0,
      tipsAmount: 0,
      calculatedAmount: 0,
    });
    await markTaskCompleted(card.id, "8 hours");

    const calc = await payments.calculatePayment({ workerId: worker.id }, farmer.id);
    expect(calc).toMatchObject({ hoursAmount: 540, tipsAmount: 250, calculatedAmount: 790 });
    expect(calc.tips).toEqual([expect.objectContaining({ taskId: card.id, amount: 250, title: "Weed the north field" })]);

    const payment = await payments.createPayment({ workerId: worker.id }, farmer.id);
    expect(payment.calculatedAmount).toBe(790);
    expect((await ds.getRepository(TaskTip).findOneByOrFail({ taskId: card.id })).paymentId).toBe(payment.id);
    await expect(board.setTip(farmer.id, card.id, 300)).rejects.toThrow(/already part of a wage payment/);

    // Cancelling the payment puts the tip back for the next one.
    await payments.cancelPayment(payment.id, farmer.id);
    expect((await ds.getRepository(TaskTip).findOneByOrFail({ taskId: card.id })).paymentId).toBeNull();
    const again = await payments.calculatePayment({ workerId: worker.id }, farmer.id);
    expect(again.tipsAmount).toBe(250);
  });

  it("pays a tip even without new attendance hours", async () => {
    const card = await announce();
    await checkIn(workers[2]);
    await board.claim(workers[2].id, card.id);
    await board.setTip(farmer.id, card.id, 400);
    await markTaskCompleted(card.id);
    const payment = await payments.createPayment({ workerId: workers[2].id }, farmer.id);
    expect(payment).toMatchObject({ calculatedAmount: 400, eligibleDays: 0, status: WorkerPaymentStatus.PENDING });
  });
});

describe("Direct task assignment needs a checked-in worker (database)", () => {
  let ds: DataSource;
  let service: TasksService;
  let farmer: User;
  let present: User;
  let absent: User;
  let cropLink: { cropId: number; planActivityId: string };

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    const repository = new TasksRepository(ds.getRepository(Task), ds.getRepository(TaskWorker), ds.getRepository(InspectionRequest));
    service = new TasksService(
      repository,
      { broadcastTaskChange: jest.fn() } as any,
      { createForUsers: jest.fn(async () => []) } as any,
      ds.getRepository(User),
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    const users = ds.getRepository(User);
    const add = (name: string, role: string, extra = {}) =>
      users.save(users.create({ name, email: `${name.replace(/\s/g, ".")}@assign.test`, role, status: "active", ...extra } as any) as unknown as User);
    farmer = await add("Farmer C", "Farmer");
    present = await add("Present Worker", "Worker", { assignedFarmerId: farmer.id });
    absent = await add("Absent Worker", "Worker", { assignedFarmerId: farmer.id });
    await ds.getRepository(Attendance).save({
      userId: present.id, farmerId: farmer.id, date: new Date().toISOString().slice(0, 10), checkIn: "08:00", status: "present", hoursWorked: 0,
    } as any);

    // A farmer's task must belong to an accepted crop-plan activity, so the
    // assignment fixtures carry a real plan + activity.
    const plot = await ds.getRepository(FarmPlot).save({
      farmerId: farmer.id, name: "Main farm", area: 10, areaUnit: "Acres", soilType: null, irrigation: null, isDefault: true,
    } as any);
    const crop = await ds.getRepository(Crop).save({
      name: "Bajra", area: 2, status: "planned", estimatedBudget: 0, expectedYield: 0, createdBy: farmer.id, timelineStatus: "confirmed",
    } as any);
    const plan = await ds.getRepository(CropPlan).save({
      farmerId: farmer.id, plotId: plot.id, supervisorId: null, refCropId: "bajra", cropName: "Bajra", variety: null,
      season: "Zaid", seasonVerified: true, sowingDate: "2027-02-01", area: 2, areaUnit: "Acres", budget: 20000,
      status: "active", assessment: {}, overrides: {}, needsVerification: false, datasetVersion: "test",
      currentVersionId: null, acceptedVersionId: null, cropId: crop.id, harvestDate: "2027-05-10",
    } as any);
    const version = await ds.getRepository(CropPlanVersion).save({
      planId: plan.id, versionNo: 1, kind: "supervisor_approved", authorId: null, authorRole: "Supervisor",
      comment: null, datasetVersion: "test",
      activities: [
        { id: "land-prep", type: "land-preparation", title: "Land preparation", description: "", start: "2027-01-10", end: "2027-01-31", resources: [], estimatedCost: null, actions: [], basis: "test" },
        { id: "sowing", type: "sowing", title: "Sowing", description: "", start: "2027-02-01", end: "2027-02-03", resources: [], estimatedCost: null, actions: [], basis: "test" },
      ],
    } as any);
    plan.currentVersionId = version.id;
    plan.acceptedVersionId = version.id;
    await ds.getRepository(CropPlan).save(plan);
    crop.planId = plan.id;
    await ds.getRepository(Crop).save(crop);
    cropLink = { cropId: Number(crop.id), planActivityId: "land-prep" };
  });

  it("assigns a task to a checked-in worker and refuses one who is not checked in", async () => {
    const task = await service.createTask({ title: "Spray neem oil", ...cropLink, workerId: present.id } as any, farmer.id, UserRole.FARMER);
    expect(task.assignedWorkers).toEqual([present.id]);
    // A second activity so this probe is not a duplicate of the open task above.
    await expect(
      service.createTask({ title: "Sow the seed", ...cropLink, planActivityId: "sowing", workerId: absent.id } as any, farmer.id, UserRole.FARMER),
    ).rejects.toThrow(/Absent Worker is not checked in today/);
  });

  it("still creates a task with no worker, for announcing", async () => {
    const task = await service.createTask({ title: "Clear the canal", ...cropLink } as any, farmer.id, UserRole.FARMER);
    expect(task.assignedWorkers ?? []).toEqual([]);
  });

  it("lets the farmer edit a task whose worker has since checked out", async () => {
    const task = await service.createTask({ title: "Spray neem oil", ...cropLink, workerId: present.id } as any, farmer.id, UserRole.FARMER);
    await ds.getRepository(Attendance).update({ userId: present.id } as any, { checkOut: "16:00", status: "pending_checkout" } as any);
    await expect(
      service.updateTask(task.id, { title: "Spray neem oil twice", workerId: present.id } as any, farmer.id, UserRole.FARMER),
    ).resolves.toMatchObject({ title: "Spray neem oil twice" });
    await expect(
      service.updateTask(task.id, { workerId: absent.id } as any, farmer.id, UserRole.FARMER),
    ).rejects.toThrow(/not checked in today/);
  });
});
