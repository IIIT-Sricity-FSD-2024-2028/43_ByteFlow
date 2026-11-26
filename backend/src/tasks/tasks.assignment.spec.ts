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
      submitTaskForReview: jest.fn(),
      markOverdueTasksUnfinished: jest.fn().mockResolvedValue([]),
    };
    notifications = { createForUsers: jest.fn().mockResolvedValue([]) };
    broadcast = { broadcastTaskChange: jest.fn() };
    service = new TasksService(repository, broadcast, notifications);
    jest
      .spyOn(service as any, "assertFarmerTaskFollowsCropPlan")
      .mockResolvedValue(undefined);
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

  it.each(["completed", "cancelled"])(
    "does not allow farmer reassignment while a task is %s",
    async (status) => {
      repository.findById.mockResolvedValue({
        id: 3,
        title: "Water field",
        createdBy: farmerId,
        status,
        assignedWorkers: [workerId],
      });
      jest
        .spyOn(service as any, "assertFarmerCanAssignWorkers")
        .mockResolvedValue(undefined);

      await expect(
        service.updateTask(
          3,
          { workerId: workerId + 1, deadline: "2025-01-02" } as any,
          farmerId,
          UserRole.FARMER,
        ),
      ).rejects.toThrow(
        "Completed and cancelled tasks cannot be reassigned.",
      );
      expect(repository.update).not.toHaveBeenCalled();
    },
  );

  it.each(["pending", "in-progress", "unfinished", "pending-review"])(
    "allows farmer reassignment while a task is %s",
    async (status) => {
      repository.findById.mockResolvedValue({
        id: 3,
        title: "Water field",
        createdBy: farmerId,
        status,
        assignedWorkers: [workerId],
      });
      jest
        .spyOn(service as any, "assertFarmerCanAssignWorkers")
        .mockResolvedValue(undefined);
      repository.update.mockResolvedValue({
        id: 3,
        title: "Water field",
        createdBy: farmerId,
        status,
        assignedWorkers: [workerId + 1],
      });

      await expect(
        service.updateTask(
          3,
          { workerId: workerId + 1, deadline: "2030-01-02" } as any,
          farmerId,
          UserRole.FARMER,
        ),
      ).resolves.toMatchObject({ assignedWorkers: [workerId + 1] });
      expect(repository.update).toHaveBeenCalled();
    },
  );

  it("allows farmer reassignment after a task becomes unfinished", async () => {
    service = new TasksService(
      repository,
      broadcast,
      notifications,
      undefined,
      { today: () => "2025-01-01" } as any,
    );
    jest
      .spyOn(service as any, "assertFarmerTaskFollowsCropPlan")
      .mockResolvedValue(undefined);
    const updatedTask = {
      id: 3,
      title: "Water field",
      createdBy: farmerId,
      status: TaskStatus.UNFINISHED,
      assignedWorkers: [workerId + 1],
    };
    repository.findById.mockResolvedValue({
      ...updatedTask,
      assignedWorkers: [workerId],
    });
    repository.update.mockResolvedValue(updatedTask);
    jest
      .spyOn(service as any, "assertFarmerCanAssignWorkers")
      .mockResolvedValue(undefined);

    await expect(
      service.updateTask(
        3,
        { workerId: workerId + 1, deadline: "2025-01-02" } as any,
        farmerId,
        UserRole.FARMER,
      ),
    ).resolves.toBe(updatedTask);
    expect(repository.update).toHaveBeenCalled();
  });

  it("requires a fresh deadline when reassigning an unfinished task", async () => {
    service = new TasksService(
      repository,
      broadcast,
      notifications,
      undefined,
      { today: () => "2025-01-01" } as any,
    );
    jest
      .spyOn(service as any, "assertFarmerTaskFollowsCropPlan")
      .mockResolvedValue(undefined);
    repository.findById.mockResolvedValue({
      id: 3,
      title: "Water field",
      createdBy: farmerId,
      status: TaskStatus.UNFINISHED,
      assignedWorkers: [workerId],
      deadline: "2024-12-31",
    });
    jest
      .spyOn(service as any, "assertFarmerCanAssignWorkers")
      .mockResolvedValue(undefined);

    await expect(
      service.updateTask(
        3,
        { workerId: workerId + 1, deadline: "2024-12-31" } as any,
        farmerId,
        UserRole.FARMER,
      ),
    ).rejects.toThrow("Set a new deadline on or after today before reassigning this task.");
  });

  it("allows the farmer to cancel a task marked unfinished after its deadline", async () => {
    const task = {
    id: 3,
    title: "Water field",
    createdBy: farmerId,
    status: TaskStatus.UNFINISHED,
    assignedWorkers: [workerId],
    };
    const cancelledTask = { ...task, status: TaskStatus.CANCELLED };
    repository.findById.mockResolvedValue(task);
    repository.update.mockResolvedValue(cancelledTask);

    await expect(
    service.cancelTask(3, farmerId, UserRole.FARMER, "Work no longer needed"),
    ).resolves.toBe(cancelledTask);
    expect(repository.update).toHaveBeenCalledWith(
    3,
    expect.objectContaining({
      status: TaskStatus.CANCELLED,
      completionReport: expect.objectContaining({
        cancelledBy: farmerId,
        cancelReason: "Work no longer needed",
      }),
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

  it("requires and stores the worker's start location and server timestamp", async () => {
    const startLocation = { latitude: 13.123, longitude: 80.234, accuracy: 18 };
    const task = {
      id: 3,
      title: "Water field",
      status: TaskStatus.PENDING,
      acceptanceStatus: "accepted",
      createdBy: farmerId,
      assignedWorkers: [workerId],
    };
    repository.findById.mockResolvedValue(task);
    repository.update.mockImplementation(async (_id: number, patch: any) => ({
      ...task,
      ...patch,
    }));

    await expect(
      service.updateTaskStatus(3, TaskStatus.IN_PROGRESS, workerId, UserRole.WORKER),
    ).rejects.toThrow(/Location access is required/);

    const updated = await service.updateTaskStatus(
      3,
      TaskStatus.IN_PROGRESS,
      workerId,
      UserRole.WORKER,
      undefined,
      startLocation,
    );

    expect(repository.update).toHaveBeenCalledWith(
      3,
      expect.objectContaining({
        status: TaskStatus.IN_PROGRESS,
        startedAt: expect.any(Date),
        startLocation,
      }),
    );
    expect(updated.startLocation).toEqual(startLocation);
    expect(broadcast.broadcastTaskChange).toHaveBeenCalledWith("updated", updated);
  });

  it("notifies the worker and farmer when a task passes its deadline unfinished", async () => {
    const task = {
      id: 3,
      title: "Water field",
      status: TaskStatus.UNFINISHED,
      createdBy: farmerId,
      assignedWorkers: [workerId],
    };
    repository.markOverdueTasksUnfinished.mockResolvedValue([task]);

    await (service as any).expireOverdueTasks();

    expect(repository.markOverdueTasksUnfinished).toHaveBeenCalledWith(
      new Date().toISOString().slice(0, 10),
    );
    expect(broadcast.broadcastTaskChange).toHaveBeenCalledWith("updated", task);
    expect(notifications.createForUsers).toHaveBeenCalledWith(
      [workerId],
      expect.objectContaining({ type: "task_unfinished", link: "/worker/tasks/3" }),
    );
    expect(notifications.createForUsers).toHaveBeenCalledWith(
      [farmerId],
      expect.objectContaining({ type: "task_unfinished", link: "/farmer/tasks" }),
    );
  });

  it("does not allow a worker to set unfinished manually", async () => {
    repository.findById.mockResolvedValue({
      id: 3,
      status: TaskStatus.PENDING,
      assignedWorkers: [workerId],
    });

    await expect(
      service.updateTaskStatus(3, TaskStatus.UNFINISHED, workerId, UserRole.WORKER),
    ).rejects.toThrow(/automatically after their deadline/);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it("expires tasks only after their due date has passed", async () => {
    repository.findById.mockResolvedValue({
      id: 3,
      status: TaskStatus.PENDING,
      deadline: "2000-01-01",
      assignedWorkers: [workerId],
    });

    await expect(
      service.submitForReview(3, workerId, {}),
    ).rejects.toThrow(/deadline passed/);
    expect(repository.submitTaskForReview).not.toHaveBeenCalled();
  });
});
