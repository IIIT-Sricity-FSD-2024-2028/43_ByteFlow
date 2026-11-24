import { DataSource } from "typeorm";
import { Task, TaskStatus, TaskWorker } from "./entities/task.entity";
import { InspectionRequest } from "../inspections/entities/inspection-request.entity";
import { User } from "../users/entities/user.entity";
import { TasksRepository } from "./tasks.repository";
import { TasksService } from "./tasks.service";
import { UserRole } from "../common/enums/role.enum";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("Task completion rating requests (database)", () => {
  let ds: DataSource;
  let service: TasksService;
  const notifications = { createForUsers: jest.fn(async () => []) };
  const gateway = { broadcastTaskChange: jest.fn(), notifyUser: jest.fn() };

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    service = new TasksService(
      new TasksRepository(
        ds.getRepository(Task),
        ds.getRepository(TaskWorker),
        ds.getRepository(InspectionRequest),
      ),
      gateway as any,
      notifications as any,
      ds.getRepository(User),
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    jest.clearAllMocks();
  });

  it("asks the farmer and the worker to rate each other when a task completes", async () => {
    const users = ds.getRepository(User);
    const farmer = await users.save(
      users.create({
        name: "Task Farmer",
        firstName: "Task",
        email: "task.farmer@test.local",
        role: "Farmer" as any,
        status: "active",
      } as any) as unknown as User,
    );
    const worker = await users.save(
      users.create({
        name: "Task Worker",
        firstName: "Task",
        email: "task.worker@test.local",
        role: "Worker" as any,
        status: "active",
      } as any) as unknown as User,
    );

    const tasks = ds.getRepository(Task);
    const task = (await tasks.save(
      tasks.create({
        title: "Harvest the north field",
        createdBy: farmer.id,
        status: TaskStatus.PENDING,
      } as any),
    )) as unknown as Task;
    await ds.query(
      `INSERT INTO task_workers (task_id, worker_id) VALUES ($1, $2)`,
      [task.id, worker.id],
    );

    await service.updateTaskStatus(
      task.id,
      TaskStatus.COMPLETED,
      farmer.id,
      UserRole.FARMER,
    );

    const payloads = notifications.createForUsers.mock.calls.map(
      (call: any[]) => call[1],
    );
    expect(
      payloads.some(
        (payload: any) =>
          payload?.type === "rating_request" &&
          String(payload.link).startsWith("/farmer/ratings") &&
          String(payload.link).includes(`task=${task.id}`) &&
          String(payload.link).includes(`worker=${worker.id}`),
      ),
    ).toBe(true);
    expect(
      payloads.some(
        (payload: any) =>
          payload?.type === "rating_request" &&
          String(payload.link).startsWith("/worker/ratings") &&
          String(payload.link).includes(`task=${task.id}`),
      ),
    ).toBe(true);
  });
});
