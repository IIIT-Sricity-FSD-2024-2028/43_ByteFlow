import { TasksService } from "./tasks.service";
import { TaskStatus } from "../common/enums/task-status.enum";
import { UserRole } from "../common/enums/role.enum";

describe("TasksService — farmer inspection", () => {
  const FARMER = 12;
  const WORKER = 7;
  const OTHER_WORKER = 8;
  let tasks: any[];
  let service: TasksService;

  beforeEach(() => {
    tasks = [
      {
        id: 1,
        title: "Water the tomato field",
        status: TaskStatus.IN_PROGRESS,
        progress: 100,
        assignedWorkers: [WORKER],
        createdBy: FARMER,
      },
    ];
    const repository: any = {
      findById: jest.fn(async (id: number) => tasks.find((t) => t.id === id)),
      submitTaskForReview: jest.fn(async (id: number, patch: any) => {
        const index = tasks.findIndex((t) => t.id === id);
        tasks[index] = { ...tasks[index], ...patch };
        return tasks[index];
      }),
      update: jest.fn(async (id: number, patch: any) => {
        const index = tasks.findIndex((t) => t.id === id);
        tasks[index] = { ...tasks[index], ...patch };
        return tasks[index];
      }),
    };
    service = new TasksService(repository, { broadcastTaskChange: jest.fn() } as any, { create: jest.fn(async () => ({})), createForUsers: jest.fn(async () => []), createForRole: jest.fn(async () => []) } as any);
  });

  it("does not let a worker mark a task completed directly", async () => {
    await expect(
      service.updateTaskStatus(1, TaskStatus.COMPLETED, WORKER, UserRole.WORKER),
    ).rejects.toThrow(/inspection/);
    expect(tasks[0].status).toBe(TaskStatus.IN_PROGRESS);
  });

  it("hides a task from workers who are not assigned to it", async () => {
    await expect(
      service.getTaskById(1, OTHER_WORKER, UserRole.WORKER),
    ).rejects.toThrow(/only view/);
    const assigned = await service.getTaskById(1, WORKER, UserRole.WORKER);
    expect(assigned.id).toBe(1);
    // Supervisors keep role-wide read access.
    const supervisor = await service.getTaskById(1, 99, UserRole.SUPERVISOR);
    expect(supervisor.id).toBe(1);
  });

  it("moves a task to pending-review with the worker's note", async () => {
    const task = await service.submitForReview(1, WORKER, { note: "Done, all rows watered" });
    expect(task.status).toBe(TaskStatus.PENDING_REVIEW);
    expect(task.completionReport).toMatchObject({
      submittedBy: WORKER,
      note: "Done, all rows watered",
    });
  });

  it("does not allow a task below 100% progress to be marked done", async () => {
    tasks[0].progress = 85;

    await expect(service.submitForReview(1, WORKER, {})).rejects.toThrow(/100%/);
    expect(tasks[0].status).toBe(TaskStatus.IN_PROGRESS);
  });

  it("rejects submissions from workers the task is not assigned to", async () => {
    await expect(service.submitForReview(1, OTHER_WORKER, {})).rejects.toThrow(/assigned/);
  });

  it("ignores any photo sent with the request", async () => {
    const task = await service.submitForReview(1, WORKER, { photoUrl: "/uploads/x.jpg" } as any);
    expect(task.completionReport).not.toHaveProperty("photoUrl");
  });

  it("locks the task for the worker while it waits for review", async () => {
    await service.submitForReview(1, WORKER, {});
    await expect(
      service.updateTaskStatus(1, TaskStatus.IN_PROGRESS, WORKER, UserRole.WORKER),
    ).rejects.toThrow(/inspection/);
  });

  it("completes the task when the farmer approves after inspecting", async () => {
    await service.submitForReview(1, WORKER, {});
    const task = await service.reviewTask(1, FARMER, UserRole.FARMER, {
      decision: "approve",
      reason: "Checked beds 1-3 on site, all clear",
    });
    expect(task.status).toBe(TaskStatus.COMPLETED);
    expect(task.completionReport).toMatchObject({
      decision: "approved",
      reviewReason: "Checked beds 1-3 on site, all clear",
    });
  });

  it("lets the farmer approve without inspection notes", async () => {
    await service.submitForReview(1, WORKER, {});
    const task = await service.reviewTask(1, FARMER, UserRole.FARMER, { decision: "approve" });
    expect(task.status).toBe(TaskStatus.COMPLETED);
  });

  it("sends the task back to in-progress with the farmer's reason", async () => {
    await service.submitForReview(1, WORKER, {});
    const task = await service.reviewTask(1, FARMER, UserRole.FARMER, {
      decision: "send-back",
      reason: "Rows 4-6 are still dry",
    });
    expect(task.status).toBe(TaskStatus.IN_PROGRESS);
    expect(task.completionReport).toMatchObject({
      decision: "sent-back",
      reviewReason: "Rows 4-6 are still dry",
    });
  });

  it("requires a reason when sending back", async () => {
    await service.submitForReview(1, WORKER, {});
    await expect(
      service.reviewTask(1, FARMER, UserRole.FARMER, { decision: "send-back" }),
    ).rejects.toThrow(/what still needs doing/);
  });

  it("only lets the farmer who created the task review it", async () => {
    await service.submitForReview(1, WORKER, {});
    await expect(
      service.reviewTask(1, 99, UserRole.FARMER, { decision: "approve" }),
    ).rejects.toThrow(/Only the farmer/);
  });

  it("refuses to review a task that was never submitted", async () => {
    await expect(
      service.reviewTask(1, FARMER, UserRole.FARMER, { decision: "approve" }),
    ).rejects.toThrow(/not waiting for inspection/);
  });

  it("reopens a completed task when the farmer says it is not done", async () => {
    tasks[0].status = TaskStatus.COMPLETED;
    const task = await service.reviewTask(1, FARMER, UserRole.FARMER, {
      decision: "send-back",
      reason: "Rows 4-6 were never watered",
    });
    expect(task.status).toBe(TaskStatus.IN_PROGRESS);
    expect(task.completionReport).toMatchObject({
      decision: "sent-back",
      reviewReason: "Rows 4-6 were never watered",
    });
  });

  it("does not reopen a completed inspection task", async () => {
    tasks[0].status = TaskStatus.COMPLETED;
    tasks[0].inspectionRequestId = 5;
    await expect(
      service.reviewTask(1, FARMER, UserRole.FARMER, {
        decision: "send-back",
        reason: "Not done",
      }),
    ).rejects.toThrow(/inspection tasks cannot be reopened/);
  });
});
