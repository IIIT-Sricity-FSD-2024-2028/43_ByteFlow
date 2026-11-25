import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { DataSource, Repository } from "typeorm";
import { InspectionRequestService } from "./inspection-request.service";
import { InspectionRequestRepository } from "./inspection-request.repository";
import { InspectionRequest } from "./entities/inspection-request.entity";
import { Inspection } from "./entities/inspection.entity";
import { InspectionsRepository } from "./inspections.repository";
import { InspectionsService } from "./inspections.service";
import { VisitQuotaService } from "./visit-quota.service";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { CreateInspectionRequestDto } from "./dto/inspection-request.dto";
import { TasksRepository } from "../tasks/tasks.repository";
import { TasksService } from "../tasks/tasks.service";
import { Task, TaskStatus, TaskWorker } from "../tasks/entities/task.entity";
import { Notification } from "../notifications/entities/notification.entity";
import { NotificationsService } from "../notifications/notifications.service";
import { User } from "../users/entities/user.entity";
import { UserRole } from "../common/enums/role.enum";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("Inspection requests (database): authz, idempotency, propagation", () => {
  let ds: DataSource;
  let users: Repository<User>;
  let requests: Repository<InspectionRequest>;
  let tasks: Repository<Task>;
  let inspections: Repository<Inspection>;
  let notifications: Repository<Notification>;
  let supervisions: Repository<Supervision>;
  let requestService: InspectionRequestService;
  let tasksService: TasksService;
  let inspectionsService: InspectionsService;
  let quotaService: VisitQuotaService;

  let farmerA: User;
  let farmerB: User;
  let supervisorA: User;
  let supervisorB: User;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    users = ds.getRepository(User);
    requests = ds.getRepository(InspectionRequest);
    tasks = ds.getRepository(Task);
    inspections = ds.getRepository(Inspection);
    notifications = ds.getRepository(Notification);
    supervisions = ds.getRepository(Supervision);

    const broadcast = {
      notifyRole: jest.fn(),
      notifyUser: jest.fn(),
      broadcastTaskChange: jest.fn(),
    } as any;
    const notificationsService = new NotificationsService(notifications, users);
    const tasksRepository = new TasksRepository(
      tasks,
      ds.getRepository(TaskWorker),
      requests,
    );
    tasksService = new TasksService(
      tasksRepository,
      broadcast,
      notificationsService,
    );
    const usersService = {
      getUserById: async (id: number) => {
        const user = await users.findOne({ where: { id } });
        if (!user) throw new NotFoundException(`User #${id} not found`);
        return user;
      },
    } as any;
    quotaService = new VisitQuotaService(requests, supervisions);
    requestService = new InspectionRequestService(
      new InspectionRequestRepository(requests),
      broadcast,
      usersService,
      tasksService,
      notificationsService,
      quotaService,
    );
    inspectionsService = new InspectionsService(
      new InspectionsRepository(inspections),
      broadcast,
      notificationsService,
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    farmerA = await users.save(
      users.create({
        name: "Farmer A",
        firstName: "A",
        email: "ir.farmer.a@test.local",
        role: "Farmer" as any,
        status: "active",
      } as any) as unknown as User,
    );
    farmerB = await users.save(
      users.create({
        name: "Farmer B",
        firstName: "B",
        email: "ir.farmer.b@test.local",
        role: "Farmer" as any,
        status: "active",
      } as any) as unknown as User,
    );
    supervisorA = await users.save(
      users.create({
        name: "Supervisor A",
        firstName: "SupA",
        email: "ir.sup.a@test.local",
        role: "Supervisor" as any,
        status: "VERIFIED",
        isVerified: true,
      } as any) as unknown as User,
    );
    supervisorB = await users.save(
      users.create({
        name: "Supervisor B",
        firstName: "SupB",
        email: "ir.sup.b@test.local",
        role: "Supervisor" as any,
        status: "VERIFIED",
        isVerified: true,
      } as any) as unknown as User,
    );
    await users.update(farmerA.id, {
      assignedSupervisorId: supervisorA.id,
    } as any);
    await users.update(farmerB.id, {
      assignedSupervisorId: supervisorB.id,
    } as any);
    farmerA = (await users.findOne({ where: { id: farmerA.id } })) as User;
    farmerB = (await users.findOne({ where: { id: farmerB.id } })) as User;
  });

  async function seedRequest(
    overrides: Partial<InspectionRequest> & { farmer?: User; supervisor?: User } = {},
  ): Promise<InspectionRequest> {
    const { farmer, supervisor, ...rest } = overrides as any;
    const farmerRow = farmer ?? farmerA;
    const supervisorRow = supervisor ?? supervisorA;
    const entity = requests.create({
      farmerId: farmerRow.id,
      farmerName: farmerRow.name,
      supervisorId: supervisorRow.id,
      requestType: "inspection" as any,
      status: "pending" as any,
      farmName: "North Field",
      preferredDate: "2026-12-01",
      ...rest,
    } as any) as unknown as InspectionRequest;
    return requests.save(entity);
  }

  async function linkedTasks(requestId: number): Promise<Task[]> {
    return tasks.find({ where: { inspectionRequestId: requestId } });
  }

  it("scopes /requests/all and /requests/pending to the supervisor", async () => {
    const own = await seedRequest();
    // Distinct farm names: the pending-duplicate partial unique index keys on
    // (farmer_id, farm_name, preferred_date), and these fixtures must coexist.
    const foreign = await seedRequest({ supervisor: supervisorB, farmName: "South Field" });
    const answered = await seedRequest({ supervisor: supervisorB, farmName: "East Field" });
    await requests.update(answered.id, {
      status: "accepted" as any,
      respondedBy: supervisorB.id,
    } as any);

    const forA = await requestService.getBySupervisor(supervisorA.id);
    expect(forA.map((r) => r.id)).toEqual([own.id]);

    const pendingForA = await requestService.getPendingBySupervisor(
      supervisorA.id,
    );
    expect(pendingForA.map((r) => r.id)).toEqual([own.id]);
    expect(pendingForA.map((r) => r.id)).not.toContain(foreign.id);

    const forB = await requestService.getBySupervisor(supervisorB.id);
    expect(new Set(forB.map((r) => r.id))).toEqual(
      new Set([foreign.id, answered.id]),
    );
  });

  it("object-level getById: 403 across farmers/supervisors, 404 unknown", async () => {
    const request = await seedRequest();

    await expect(
      requestService.getById(request.id, farmerB.id, UserRole.FARMER),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      requestService.getById(request.id, supervisorB.id, UserRole.SUPERVISOR),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(requestService.getById(999999)).rejects.toBeInstanceOf(
      NotFoundException,
    );

    expect(
      (await requestService.getById(request.id, farmerA.id, UserRole.FARMER))
        .id,
    ).toBe(request.id);
    expect(
      (
        await requestService.getById(
          request.id,
          supervisorA.id,
          UserRole.SUPERVISOR,
        )
      ).id,
    ).toBe(request.id);
  });

  it("rejects a duplicate pending create with 409 and allows a different date", async () => {
    await requestService.create(
      {
        requestType: "inspection" as any,
        farmName: "North Field",
        preferredDate: "2026-12-01",
      },
      farmerA.id,
    );

    await expect(
      requestService.create(
        {
          requestType: "inspection" as any,
          farmName: "North Field",
          preferredDate: "2026-12-01",
        },
        farmerA.id,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    const other = await requestService.create(
      {
        requestType: "inspection" as any,
        farmName: "North Field",
        preferredDate: "2026-12-02",
      },
      farmerA.id,
    );
    expect(other.id).toBeDefined();
  });

  it("creates exactly one task on accept and is idempotent on repeat", async () => {
    const request = await requestService.create(
      {
        requestType: "inspection" as any,
        farmName: "North Field",
        preferredDate: "2026-12-01",
      },
      farmerA.id,
    );
    expect(request.supervisorId).toBe(supervisorA.id);

    const accepted = await requestService.respond(
      request.id,
      { status: "accepted" as any } as any,
      supervisorA.id,
    );
    expect(accepted.status).toBe("accepted");
    expect(accepted.respondedBy).toBe(supervisorA.id);

    const created = await linkedTasks(request.id);
    expect(created).toHaveLength(1);
    expect(created[0].title).toBe("Farm Inspection");
    expect(Number(created[0].createdBy)).toBe(supervisorA.id);
    expect(created[0].assignedWorkers ?? []).toEqual([]);

    const again = await requestService.respond(
      request.id,
      { status: "accepted" as any } as any,
      supervisorA.id,
    );
    expect(again.status).toBe("accepted");
    expect(await linkedTasks(request.id)).toHaveLength(1);

    const supervisorRows = await notifications.find({
      where: { userId: supervisorA.id },
    });
    expect(
      supervisorRows.filter((n) => n.type === "inspection_request_created"),
    ).toHaveLength(1);
    const farmerRows = await notifications.find({
      where: { userId: farmerA.id },
    });
    expect(
      farmerRows.filter((n) => n.type === "inspection_request_accepted"),
    ).toHaveLength(1);
  });

  it("serializes two concurrent accepts into one task", async () => {
    const request = await seedRequest();

    const results = await Promise.all([
      requestService.respond(
        request.id,
        { status: "accepted" as any } as any,
        supervisorA.id,
      ),
      requestService.respond(
        request.id,
        { status: "accepted" as any } as any,
        supervisorA.id,
      ),
    ]);
    expect(results.every((r) => r.status === "accepted")).toBe(true);
    expect(await linkedTasks(request.id)).toHaveLength(1);
  });

  it("403s a supervisor responding to someone else's request", async () => {
    const request = await seedRequest();
    await expect(
      requestService.respond(
        request.id,
        { status: "accepted" as any } as any,
        supervisorB.id,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const stored = await requests.findOneByOrFail({ id: request.id });
    expect(stored.status).toBe("pending");
    expect(Number(stored.supervisorId)).toBe(supervisorA.id);
    expect(stored.respondedBy).toBeNull();
  });

  it("400s an invalid or missing decision", async () => {
    const request = await seedRequest();

    await expect(
      requestService.respond(
        request.id,
        { status: "pending" as any } as any,
        supervisorA.id,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      requestService.respond(request.id, {} as any, supervisorA.id),
    ).rejects.toBeInstanceOf(BadRequestException);

    const stored = await requests.findOneByOrFail({ id: request.id });
    expect(stored.status).toBe("pending");
  });

  it("409s reject-after-accept", async () => {
    const request = await seedRequest();
    await requestService.respond(
      request.id,
      { status: "accepted" as any } as any,
      supervisorA.id,
    );

    await expect(
      requestService.respond(
        request.id,
        { status: "rejected" as any } as any,
        supervisorA.id,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    const stored = await requests.findOneByOrFail({ id: request.id });
    expect(stored.status).toBe("accepted");
    expect(await linkedTasks(request.id)).toHaveLength(1);
  });

  it("notifies the farmer on decline with the response note", async () => {
    const request = await seedRequest();

    await requestService.respond(
      request.id,
      {
        status: "rejected" as any,
        responseNote: "No capacity this week",
      } as any,
      supervisorA.id,
    );

    const rows = await notifications.find({
      where: { userId: farmerA.id },
    });
    const declined = rows.find(
      (n) => n.type === "inspection_request_declined",
    );
    expect(declined).toBeDefined();
    expect(declined?.body).toContain("No capacity this week");
    expect(await linkedTasks(request.id)).toHaveLength(0);
  });

  it("completes the request when its task is completed, idempotently", async () => {
    const request = await seedRequest();
    await requestService.respond(
      request.id,
      { status: "accepted" as any } as any,
      supervisorA.id,
    );
    const [task] = await linkedTasks(request.id);

    await tasksService.updateTaskStatus(
      task.id,
      TaskStatus.COMPLETED,
      supervisorA.id,
      UserRole.SUPERVISOR,
    );
    let stored = await requests.findOneByOrFail({ id: request.id });
    expect(stored.status).toBe("completed");

    await tasksService.updateTaskStatus(
      task.id,
      TaskStatus.COMPLETED,
      supervisorA.id,
      UserRole.SUPERVISOR,
    );
    stored = await requests.findOneByOrFail({ id: request.id });
    expect(stored.status).toBe("completed");

    const rows = await notifications.find({ where: { userId: farmerA.id } });
    expect(
      rows.filter((n) => n.type === "inspection_completed"),
    ).toHaveLength(1);
  });

  it("inspection submit closes request + task, and a second submit is 400", async () => {
    const request = await seedRequest();
    await requestService.respond(
      request.id,
      { status: "accepted" as any } as any,
      supervisorA.id,
    );
    const [task] = await linkedTasks(request.id);

    const inspection = await inspectionsService.create(
      {
        farmName: "North Field",
        inspectionDate: "2026-12-01",
        inspectionRequestId: request.id,
      } as any,
      supervisorA.id,
    );
    expect(Number(inspection.inspectionRequestId)).toBe(request.id);
    expect(Number(inspection.farmerId)).toBe(farmerA.id);

    const storedTask = await tasks.findOneByOrFail({ id: task.id });
    expect(storedTask.status).toBe(TaskStatus.COMPLETED);
    const storedRequest = await requests.findOneByOrFail({ id: request.id });
    expect(storedRequest.status).toBe("completed");

    await expect(
      inspectionsService.create(
        {
          farmName: "North Field",
          inspectionDate: "2026-12-01",
          inspectionRequestId: request.id,
        } as any,
        supervisorA.id,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(
      await inspections.count({
        where: { inspectionRequestId: request.id },
      }),
    ).toBe(1);

    const rows = await notifications.find({ where: { userId: farmerA.id } });
    expect(
      rows.filter((n) => n.type === "inspection_completed"),
    ).toHaveLength(1);
  });

  it("403s an inspection submit by a supervisor who does not own the request", async () => {
    const request = await seedRequest();
    await requestService.respond(
      request.id,
      { status: "accepted" as any } as any,
      supervisorA.id,
    );

    await expect(
      inspectionsService.create(
        {
          farmName: "North Field",
          inspectionDate: "2026-12-01",
          inspectionRequestId: request.id,
        } as any,
        supervisorB.id,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("delete of an accepted request cancels the linked task", async () => {
    const request = await seedRequest();
    await requestService.respond(
      request.id,
      { status: "accepted" as any } as any,
      supervisorA.id,
    );
    const [task] = await linkedTasks(request.id);

    const deleted = await requestService.delete(
      request.id,
      farmerA.id,
      UserRole.FARMER,
    );
    expect(deleted).toBe(true);
    expect(await requests.findOne({ where: { id: request.id } })).toBeNull();

    const storedTask = await tasks.findOneByOrFail({ id: task.id });
    expect(storedTask.status).toBe(TaskStatus.CANCELLED);
  });

  it("refuses to delete a completed request (400) and foreign delete (403)", async () => {
    const request = await seedRequest();
    await requestService.respond(
      request.id,
      { status: "accepted" as any } as any,
      supervisorA.id,
    );
    await requests.update(request.id, { status: "completed" } as any);

    await expect(
      requestService.delete(request.id, farmerA.id, UserRole.FARMER),
    ).rejects.toBeInstanceOf(BadRequestException);

    const foreign = await seedRequest();
    await expect(
      requestService.delete(foreign.id, farmerB.id, UserRole.FARMER),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  describe("CreateInspectionRequestDto validation", () => {
    it("rejects messages longer than 2000 characters", async () => {
      const dto = plainToInstance(CreateInspectionRequestDto, {
        requestType: "inspection",
        message: "x".repeat(2001),
      });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === "message")).toBe(true);
    });

    it("rejects a preferredDate that is not YYYY-MM-DD", async () => {
      const dto = plainToInstance(CreateInspectionRequestDto, {
        requestType: "inspection",
        preferredDate: "01/12/2026",
      });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === "preferredDate")).toBe(true);
    });
  });

  it("DB enforces one pending request per farmer+farm+date (dedupe index)", async () => {
    const indexRows = await ds.query(
      `select indexdef from pg_indexes where indexname = 'UQ_inspection_requests_pending_duplicate'`,
    );
    expect(indexRows.length).toBe(1);
    // The index must be the expression form from the committed migration, not
    // the abandoned generated-column variant (which left a column + a different
    // index shape on one local database during development).
    expect(String(indexRows[0].indexdef)).toMatch(/COALESCE/i);
    expect(String(indexRows[0].indexdef)).toMatch(/status.*pending/i);
    const generatedColumn = await ds.query(
      `select column_name from information_schema.columns
        where table_name = 'inspection_requests' and column_name = 'pending_dedupe_key'`,
    );
    expect(generatedColumn.length).toBe(0);

    await seedRequest({ farmName: "Dedupe Field" });
    await expect(seedRequest({ farmName: "Dedupe Field" })).rejects.toBeTruthy();
  });

  it("task writes cannot detach or bypass the inspection lifecycle", async () => {
    const request = await seedRequest({ farmName: "Write Guard Field" });
    await requestService.respond(
      request.id,
      { status: "accepted" as any } as any,
      supervisorA.id,
    );
    const linked = (await linkedTasks(request.id))[0];
    expect(linked).toBeTruthy();

    // N1: PUT /tasks/:id must not rewrite the server-owned link...
    await expect(
      tasksService.updateTask(
        linked.id,
        { inspectionRequestId: 999 } as any,
        supervisorA.id,
        UserRole.SUPERVISOR,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    // ...nor complete/reopen an inspection task behind the request's back.
    await expect(
      tasksService.updateTask(
        linked.id,
        { status: TaskStatus.COMPLETED } as any,
        supervisorA.id,
        UserRole.SUPERVISOR,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    // N2: cancelling a request-backed task directly would strand the request.
    await expect(
      tasksService.cancelTask(linked.id, supervisorA.id, UserRole.SUPERVISOR),
    ).rejects.toBeInstanceOf(BadRequestException);

    // N3: once completed, an inspection task cannot be moved back.
    await tasksService.updateTaskStatus(
      linked.id,
      TaskStatus.COMPLETED,
      supervisorA.id,
      UserRole.SUPERVISOR,
    );
    await expect(
      tasksService.updateTaskStatus(
        linked.id,
        TaskStatus.PENDING,
        supervisorA.id,
        UserRole.SUPERVISOR,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("task creation cannot set the inspection link, status-cancel is refused, and review approval propagates", async () => {
    // N5: only the accept path may create the linked task.
    await expect(
      tasksService.createTask(
        {
          title: "Forged inspection task",
          description: "should be rejected",
          inspectionRequestId: 1,
        } as any,
        supervisorA.id,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    // N2 (second door): PATCH status cancelled on a request-backed task.
    const request = await seedRequest({ farmName: "Cancel Door Field" });
    await requestService.respond(
      request.id,
      { status: "accepted" as any } as any,
      supervisorA.id,
    );
    const linked = (await linkedTasks(request.id))[0];
    await expect(
      tasksService.updateTaskStatus(
        linked.id,
        TaskStatus.CANCELLED,
        supervisorA.id,
        UserRole.SUPERVISOR,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    // N7: approving a request-backed task through the review endpoint closes
    // the request instead of leaving it accepted with a completed task.
    const reviewRequest = await seedRequest({ farmName: "Review Gate Field" });
    await requestService.respond(
      reviewRequest.id,
      { status: "accepted" as any } as any,
      supervisorA.id,
    );
    const reviewTask = (await linkedTasks(reviewRequest.id))[0];
    await tasksService.updateTaskStatus(
      reviewTask.id,
      TaskStatus.PENDING_REVIEW,
      supervisorA.id,
      UserRole.SUPERVISOR,
    );
    const reviewed = await tasksService.reviewTask(
      reviewTask.id,
      supervisorA.id,
      UserRole.SUPERVISOR,
      { decision: "approve" },
    );
    expect(reviewed.status).toBe(TaskStatus.COMPLETED);
    const stored = await requests.findOne({ where: { id: reviewRequest.id } });
    expect(stored?.status).toBe("completed");

    // N6: an ordinary task still accepts a status change through PUT (the
    // farmer edit modal sends it).
    const plain = await tasksService.createTask(
      { title: "Ordinary task", description: "plain" } as any,
      supervisorA.id,
    );
    const updated = await tasksService.updateTask(
      plain.id,
      { status: TaskStatus.COMPLETED } as any,
      supervisorA.id,
      UserRole.SUPERVISOR,
    );
    expect(updated.status).toBe(TaskStatus.COMPLETED);
  });
});
