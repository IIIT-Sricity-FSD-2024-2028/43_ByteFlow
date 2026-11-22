import { TasksService } from "./tasks.service";
import { TaskStatus } from "../common/enums/task-status.enum";
import { UserRole } from "../common/enums/role.enum";

describe("TasksService — worker assignment acceptance", () => {
  const farmerId = 12;
  const workerId = 7;
  let repository: any;
  let notifications: any;
  let broadcast: any;
  let service: TasksService;

  beforeEach(() => {
    repository = {
      respondToAssignment: jest.fn(),
      findExpiredAssignments: jest.fn().mockResolvedValue([]),
      expireAssignment: jest.fn(),
      findById: jest.fn(),
      update: jest.fn(),
    };
    notifications = { createForUsers: jest.fn().mockResolvedValue([]) };
    broadcast = { broadcastTaskChange: jest.fn() };
    service = new TasksService(repository, broadcast, notifications);
  });

  it("records a worker acceptance, broadcasts the update, and notifies the farmer", async () => {
    const task = { id: 3, title: "Water field", createdBy: farmerId };
    repository.respondToAssignment.mockResolvedValue(task);

    await expect(service.respondToAssignment(3, workerId, true)).resolves.toBe(task);

    expect(repository.respondToAssignment).toHaveBeenCalledWith(3, workerId, true);
    expect(broadcast.broadcastTaskChange).toHaveBeenCalledWith("updated", task);
    expect(notifications.createForUsers).toHaveBeenCalledWith(
      [farmerId],
      expect.objectContaining({
        type: "task_assignment_accepted",
        title: "Worker accepted the task",
        link: "/farmer/tasks",
        dedupeKey: `task:3:accepted:${workerId}`,
      }),
    );
  });

  it("notifies the farmer when the worker declines", async () => {
    const task = { id: 3, title: "Water field", createdBy: farmerId };
    repository.respondToAssignment.mockResolvedValue(task);

    await service.respondToAssignment(3, workerId, false);

    expect(notifications.createForUsers).toHaveBeenCalledWith(
      [farmerId],
      expect.objectContaining({
        type: "task_assignment_declined",
        body: `Water field was declined by worker #${workerId}. Assign it to another worker.`,
        link: "/farmer/tasks",
        dedupeKey: `task:3:declined:${workerId}`,
      }),
    );
  });

  it("removes expired assignments and notifies the farmer", async () => {
    const candidate = { id: 3 };
    const expired = { id: 3, title: "Water field", createdBy: farmerId };
    repository.findExpiredAssignments.mockResolvedValue([candidate]);
    repository.expireAssignment.mockResolvedValue(expired);

    await (service as any).expirePendingAssignments();

    expect(repository.expireAssignment).toHaveBeenCalledWith(3);
    expect(broadcast.broadcastTaskChange).toHaveBeenCalledWith("updated", expired);
    expect(notifications.createForUsers).toHaveBeenCalledWith(
      [farmerId],
      expect.objectContaining({
        type: "task_assignment_expired",
        title: "Worker did not accept the task",
        link: "/farmer/tasks",
      }),
    );
  });

  it("requires a pending worker to accept before starting", async () => {
    repository.findById.mockResolvedValue({
      id: 3,
      status: TaskStatus.PENDING,
      acceptanceStatus: "awaiting",
      assignedWorkers: [workerId],
    });

    await expect(
      service.updateTaskStatus(3, TaskStatus.IN_PROGRESS, workerId, UserRole.WORKER),
    ).rejects.toThrow(/Accept this assignment/);
    expect(repository.update).not.toHaveBeenCalled();
  });
});
