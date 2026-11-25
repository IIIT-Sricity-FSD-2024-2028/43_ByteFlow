import { DataSource, Repository } from "typeorm";
import { TasksService } from "./tasks.service";
import { TasksRepository } from "./tasks.repository";
import { Task, TaskWorker } from "./entities/task.entity";
import { User } from "../users/entities/user.entity";
import { Crop, CropStatus } from "../crops/entities/crop.entity";
import {
  CropPlan,
  CropPlanVersion,
  FarmPlot,
} from "../crop-planning/entities/plan.entities";
import { InspectionRequest } from "../inspections/entities/inspection-request.entity";
import { UserRole } from "../common/enums/role.enum";
import { TaskStatus } from "../common/enums/task-status.enum";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

/**
 * Regression tests for the business rule that a farmer's task belongs to an
 * accepted crop-plan activity.
 *
 * Before this rule the API accepted any title with no crop, and accepted a
 * `cropId` belonging to another farmer, so a farmer could put unrelated work on
 * a worker's schedule (and a worker's completion record could not be traced to
 * a plan).
 */
describe("TasksService — crop-plan linkage", () => {
  let ds: DataSource;
  let service: TasksService;
  let users: Repository<User>;
  let crops: Repository<Crop>;
  let plans: Repository<CropPlan>;
  let versions: Repository<CropPlanVersion>;
  let plots: Repository<FarmPlot>;

  const notifications: any = { createForUsers: jest.fn().mockResolvedValue([]) };
  const broadcast: any = { broadcastTaskChange: jest.fn() };

  let farmerId: number;
  let otherFarmerId: number;
  let workerId: number;
  let cropId: number;
  let otherCropId: number;

  const activities = [
    { id: "land-prep", type: "land-preparation", title: "Land preparation", description: "", start: "2027-01-10", end: "2027-01-31", resources: [], estimatedCost: null, actions: [], basis: "test" },
    { id: "sowing", type: "sowing", title: "Sowing", description: "", start: "2027-02-01", end: "2027-02-03", resources: [], estimatedCost: null, actions: [], basis: "test" },
    { id: "harvest", type: "harvest", title: "Harvest", description: "", start: "2027-05-01", end: "2027-05-10", resources: [], estimatedCost: null, actions: [], basis: "test" },
  ];

  async function makeActivePlan(farmer: number, plot: FarmPlot, crop: Crop): Promise<CropPlan> {
    const plan = await plans.save(
      plans.create({
        farmerId: farmer,
        plotId: plot.id,
        supervisorId: null,
        refCropId: "bajra",
        cropName: "Bajra",
        variety: null,
        season: "Zaid",
        seasonVerified: true,
        sowingDate: "2027-02-01",
        area: 2,
        areaUnit: "Acres",
        budget: 20000,
        status: "active",
        assessment: {},
        overrides: {},
        needsVerification: false,
        datasetVersion: "test",
        currentVersionId: null,
        acceptedVersionId: null,
        cropId: crop.id,
        harvestDate: "2027-05-10",
        actualYield: null,
        yieldUnit: null,
      }),
    );
    const version = await versions.save(
      versions.create({
        planId: plan.id,
        versionNo: 1,
        kind: "supervisor_approved",
        activities: activities as any,
        authorId: null,
        authorRole: "Supervisor",
        comment: null,
        datasetVersion: "test",
      }),
    );
    plan.currentVersionId = version.id;
    plan.acceptedVersionId = version.id;
    await plans.save(plan);
    crop.planId = plan.id;
    await crops.save(crop);
    return plan;
  }

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    users = ds.getRepository(User);
    crops = ds.getRepository(Crop);
    plans = ds.getRepository(CropPlan);
    versions = ds.getRepository(CropPlanVersion);
    plots = ds.getRepository(FarmPlot);

    const repository = new TasksRepository(
      ds.getRepository(Task),
      ds.getRepository(TaskWorker),
      ds.getRepository(InspectionRequest),
    );
    service = new TasksService(
      repository,
      broadcast,
      notifications,
      users,
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    jest.clearAllMocks();

    const farmer = await users.save(
      users.create({ name: "Plan Farmer", role: UserRole.FARMER, email: "plan.farmer@test.local", isVerified: true, isActive: true }),
    );
    const other = await users.save(
      users.create({ name: "Other Farmer", role: UserRole.FARMER, email: "other.farmer@test.local", isVerified: true, isActive: true }),
    );
    const worker = await users.save(
      users.create({ name: "Plan Worker", role: UserRole.WORKER, phone: "9000000001", assignedFarmerId: farmer.id, createdBy: farmer.id, isActive: true }),
    );
    farmerId = Number(farmer.id);
    otherFarmerId = Number(other.id);
    workerId = Number(worker.id);

    const plot = await plots.save(
      plots.create({ farmerId, name: "Main farm", area: 10, areaUnit: "Acres", soilType: null, irrigation: null, isDefault: true }),
    );
    const otherPlot = await plots.save(
      plots.create({ farmerId: otherFarmerId, name: "Other farm", area: 5, areaUnit: "Acres", soilType: null, irrigation: null, isDefault: true }),
    );

    const crop = await crops.save(
      crops.create({
        name: "Bajra",
        area: 2,
        status: CropStatus.PLANNED,
        estimatedBudget: 20000,
        expectedYield: 0,
        createdBy: farmerId,
        timelineStatus: "confirmed",
        timeline: activities.map((a) => ({ ...a, date: a.start, status: "pending" })),
      }),
    );
    const otherCrop = await crops.save(
      crops.create({
        name: "Bajra",
        area: 2,
        status: CropStatus.PLANNED,
        estimatedBudget: 20000,
        expectedYield: 0,
        createdBy: otherFarmerId,
        timelineStatus: "confirmed",
        timeline: activities.map((a) => ({ ...a, date: a.start, status: "pending" })),
      }),
    );
    await makeActivePlan(farmerId, plot, crop);
    await makeActivePlan(otherFarmerId, otherPlot, otherCrop);
    cropId = Number(crop.id);
    otherCropId = Number(otherCrop.id);

    // The worker is on duty today, so assignment itself is allowed.
    await ds.query(
      `INSERT INTO attendance ("user_id","farmer_id","date","check_in","check_out","status")
       VALUES ($1, $2, (now() AT TIME ZONE 'Asia/Kolkata')::date, to_char(now(),'HH24:MI'), NULL, 'present')`,
      [workerId, farmerId],
    );
  });

  it("rejects a farmer task that has no crop plan at all", async () => {
    await expect(
      service.createTask(
        { title: "Dig a random ditch", priority: "medium" as any, assignedWorkers: [workerId] } as any,
        farmerId,
        UserRole.FARMER,
      ),
    ).rejects.toThrow(/crop-plan activity|must belong to one of your crop plans/i);
  });

  it("rejects a task whose cropId points at another farmer's crop", async () => {
    await expect(
      service.createTask(
        {
          title: "Land preparation",
          priority: "medium" as any,
          cropId: otherCropId,
          planActivityId: "land-prep",
          assignedWorkers: [workerId],
        } as any,
        farmerId,
        UserRole.FARMER,
      ),
    ).rejects.toThrow(/another farmer/i);
  });

  it("rejects a fabricated plan activity id", async () => {
    await expect(
      service.createTask(
        {
          title: "Land preparation",
          priority: "medium" as any,
          cropId,
          planActivityId: "not-a-real-activity",
          assignedWorkers: [workerId],
        } as any,
        farmerId,
        UserRole.FARMER,
      ),
    ).rejects.toThrow(/not in the accepted timeline/i);
  });

  it("accepts a task linked to a real activity of the farmer's own active plan", async () => {
    const task = await service.createTask(
      {
        title: "Land preparation",
        priority: "medium" as any,
        deadline: "2027-01-20",
        cropId,
        planActivityId: "land-prep",
        assignedWorkers: [workerId],
      } as any,
      farmerId,
      UserRole.FARMER,
    );
    expect(task.cropId).toBe(cropId);
    expect((task as any).planActivityId).toBe("land-prep");

    const stored = await ds.getRepository(Task).findOne({ where: { id: task.id } });
    expect(stored?.cropId).toBe(cropId);
    expect(stored?.planActivityId).toBe("land-prep");

    const links = await ds.getRepository(TaskWorker).find({ where: { taskId: task.id } });
    expect(links.map((l) => Number(l.workerId))).toEqual([workerId]);
  });

  it("rejects a scheduled date before the plan's first activity", async () => {
    await expect(
      service.createTask(
        {
          title: "Land preparation",
          priority: "medium" as any,
          deadline: "2026-12-01",
          cropId,
          planActivityId: "land-prep",
          assignedWorkers: [workerId],
        } as any,
        farmerId,
        UserRole.FARMER,
      ),
    ).rejects.toThrow(/before this plan starts/i);
  });

  it("rejects a second open task for the same plan activity", async () => {
    await service.createTask(
      {
        title: "Land preparation",
        priority: "medium" as any,
        deadline: "2027-01-20",
        cropId,
        planActivityId: "land-prep",
        assignedWorkers: [workerId],
      } as any,
      farmerId,
      UserRole.FARMER,
    );

    await expect(
      service.createTask(
        {
          title: "Land preparation again",
          priority: "low" as any,
          deadline: "2027-01-21",
          cropId,
          planActivityId: "land-prep",
          assignedWorkers: [workerId],
        } as any,
        farmerId,
        UserRole.FARMER,
      ),
    ).rejects.toThrow(/already has an open task/i);
  });

  it("does not allow a cancelled task to be restarted", async () => {
    const task = await service.createTask(
      {
        title: "Land preparation",
        priority: "medium" as any,
        deadline: "2027-01-20",
        cropId,
        planActivityId: "land-prep",
        assignedWorkers: [workerId],
      } as any,
      farmerId,
      UserRole.FARMER,
    );
    await ds.getRepository(Task).update(task.id, { status: TaskStatus.CANCELLED, acceptanceStatus: "accepted" });

    await expect(
      service.updateTaskStatus(task.id, TaskStatus.IN_PROGRESS, workerId, UserRole.WORKER),
    ).rejects.toThrow(/cancelled and cannot be changed/i);
  });

  it("does not allow a legacy plan-less task to be given to a worker", async () => {
    const legacy = await ds.getRepository(Task).save(
      ds.getRepository(Task).create({
        title: "Legacy task",
        status: TaskStatus.PENDING,
        priority: "medium" as any,
        createdBy: farmerId,
      }),
    );

    await expect(
      service.updateTask(
        legacy.id,
        { assignedWorkers: [workerId] } as any,
        farmerId,
        UserRole.FARMER,
      ),
    ).rejects.toThrow(/crop-plan|must belong to one of your crop plans|Select a crop-plan activity/i);
  });

  it("lets a supervisor keep an unassigned to-do without a crop plan", async () => {
    const supervisor = await users.save(
      users.create({ name: "Queue Supervisor", role: UserRole.SUPERVISOR, email: "queue.supervisor@test.local", isVerified: true, isActive: true }),
    );
    const task = await service.createTask(
      { title: "Visit Green Valley Farm", priority: "medium" as any, status: "pending" as any } as any,
      Number(supervisor.id),
      UserRole.SUPERVISOR,
    );
    expect(task.title).toBe("Visit Green Valley Farm");
    expect(task.cropId ?? null).toBeNull();
  });

  it("refuses to assign a supervisor's plan-less to-do to a worker", async () => {
    const supervisor = await users.save(
      users.create({ name: "Queue Supervisor 2", role: UserRole.SUPERVISOR, email: "queue.supervisor2@test.local", isVerified: true, isActive: true }),
    );
    await expect(
      service.createTask(
        { title: "Visit Green Valley Farm", priority: "medium" as any, assignedWorkers: [workerId] } as any,
        Number(supervisor.id),
        UserRole.SUPERVISOR,
      ),
    ).rejects.toThrow(/must belong to a crop-plan activity/i);
  });
});
