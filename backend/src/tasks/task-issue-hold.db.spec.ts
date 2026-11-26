import { DataSource } from "typeorm";
import { UserRole } from "../common/enums/role.enum";
import { TaskStatus } from "../common/enums/task-status.enum";
import { InspectionRequest } from "../inspections/entities/inspection-request.entity";
import { Issue, IssueCategory, IssuePriority, IssueStatus } from "../issues/entities/issue.entity";
import { IssuesRepository } from "../issues/issues.repository";
import { IssuesService } from "../issues/issues.service";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";
import { User } from "../users/entities/user.entity";
import { Task, TaskWorker } from "./entities/task.entity";
import { TasksRepository } from "./tasks.repository";
import { TasksService } from "./tasks.service";

describe("A task is on hold while an issue about it is open (database)", () => {
  let ds: DataSource;
  let tasks: TasksService;
  let issues: IssuesService;
  const notifications = { createForUsers: jest.fn(async () => []), createForRole: jest.fn(async () => []) };
  let farmer: User;
  let worker: User;
  let otherWorker: User;
  let task: Task;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    const users = ds.getRepository(User);
    tasks = new TasksService(
      new TasksRepository(ds.getRepository(Task), ds.getRepository(TaskWorker), ds.getRepository(InspectionRequest)),
      { broadcastTaskChange: jest.fn() } as any,
      notifications as any,
      users,
    );
    issues = new IssuesService(
      new IssuesRepository(ds.getRepository(Issue), users),
      { broadcastIssueChange: jest.fn() } as any,
      {} as any,
      notifications as any,
      users,
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    jest.clearAllMocks();
    const users = ds.getRepository(User);
    const add = (name: string, role: string, extra = {}) =>
      users.save(users.create({ name, email: `${name.replace(/\s/g, ".")}@hold.test`, role, status: "active", ...extra } as any) as unknown as User);
    farmer = await add("Farmer H", "Farmer");
    worker = await add("Worker H", "Worker", { assignedFarmerId: farmer.id });
    otherWorker = await add("Worker J", "Worker", { assignedFarmerId: farmer.id });
    task = await ds.getRepository(Task).save({ title: "Spray the orchard", status: "pending", createdBy: farmer.id } as any);
    await ds.getRepository(TaskWorker).insert({ taskId: task.id, workerId: worker.id });
  });

  const report = (by: User = worker) =>
    issues.create(
      {
        title: "Sprayer nozzle blocked",
        description: "The sprayer nozzle is blocked and the spray does not come out",
        category: IssueCategory.EQUIPMENT,
        priority: IssuePriority.MEDIUM,
        taskId: task.id,
      },
      by.id,
    );
  const workerMoves = () => tasks.updateTaskStatus(
    task.id,
    TaskStatus.IN_PROGRESS,
    worker.id,
    UserRole.WORKER,
    undefined,
    { latitude: 13.123, longitude: 80.234, accuracy: 18 },
  );

  it("lets only a worker on the task raise an issue about it", async () => {
    await expect(report(otherWorker)).rejects.toThrow(/assigned to you/);
    expect((await report()).taskId).toBe(task.id);
  });

  it("holds the task until the farmer resolves the issue and the worker confirms", async () => {
    const issue = await report();
    expect((await tasks.getWorkerTasks(worker.id, worker.id, UserRole.WORKER))[0]).toMatchObject({
      blockingIssue: { id: issue.id, status: "open" },
    });
    await expect(workerMoves()).rejects.toThrow(/on hold until the issue "Sprayer nozzle blocked"/);
    await expect(tasks.submitForReview(task.id, worker.id, {})).rejects.toThrow(/on hold/);

    // The worker cannot resolve or close it themselves.
    await expect(issues.updateStatus(issue.id, IssueStatus.RESOLVED, "Worker H", undefined, worker.id, UserRole.WORKER)).rejects.toThrow(
      /Your farmer resolves/,
    );
    await expect(issues.updateStatus(issue.id, IssueStatus.CLOSED, "Worker H", undefined, worker.id, UserRole.WORKER)).rejects.toThrow(
      /after your farmer marks the issue resolved/,
    );

    // The farmer resolves it (Take Action); the worker is asked to confirm.
    await issues.update(issue.id, { status: IssueStatus.RESOLVED, resolutionNotes: "Cleaned the nozzle" }, farmer.id, UserRole.FARMER, "Farmer H");
    expect(notifications.createForUsers).toHaveBeenCalledWith([worker.id], expect.objectContaining({ body: expect.stringMatching(/confirm the fix/) }));
    await expect(workerMoves()).rejects.toThrow(/Confirm the fix in My Issues/);
    // Only the worker can close it.
    await expect(issues.update(issue.id, { status: IssueStatus.CLOSED }, farmer.id, UserRole.FARMER, "Farmer H")).rejects.toThrow(
      /worker who reported this task issue confirms/,
    );

    await issues.updateStatus(issue.id, IssueStatus.CLOSED, "Worker H", "Confirmed fixed", worker.id, UserRole.WORKER);
    await expect(workerMoves()).resolves.toMatchObject({ status: TaskStatus.IN_PROGRESS });
    expect(((await tasks.getTaskById(task.id, worker.id, UserRole.WORKER)) as any).blockingIssue).toBeNull();
  });

  it("puts the task back on hold when the worker reopens the issue", async () => {
    const issue = await report();
    await issues.update(issue.id, { status: IssueStatus.RESOLVED }, farmer.id, UserRole.FARMER, "Farmer H");
    await issues.reopen(issue.id, worker.id, UserRole.WORKER, "The nozzle is still blocked");
    await expect(workerMoves()).rejects.toThrow(/on hold/);
  });

  it("does not hold tasks for issues that are not about a task", async () => {
    await issues.create(
      { title: "Gate broken", description: "The gate near the shed is broken and will not close", category: IssueCategory.INFRASTRUCTURE, priority: IssuePriority.LOW },
      worker.id,
    );
    await expect(workerMoves()).resolves.toMatchObject({ status: TaskStatus.IN_PROGRESS });
  });
});
