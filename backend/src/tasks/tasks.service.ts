import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Inject,
  forwardRef,
  OnModuleInit,
  OnModuleDestroy,
  Optional,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { TasksRepository } from "./tasks.repository";
import { Task, TaskStatus, TaskPriority } from "./entities/task.entity";
import {
  assertIsoDate,
  assertNumber,
  assertText,
} from "../common/validation/domain-validation";
import { CreateTaskDto } from "./dto/create-task.dto";
import { UpdateTaskDto } from "./dto/update-task.dto";
import { TaskStartLocationDto } from "./dto/update-task-status.dto";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { NotificationsService } from "../notifications/notifications.service";
import { normalizeDate } from "../common/utils/date.utils";
import { UserRole } from "../common/enums/role.enum";
import { EntityManager } from "typeorm";
import { InspectionRequest } from "../inspections/entities/inspection-request.entity";
import { User } from "../users/entities/user.entity";
import { Crop } from "../crops/entities/crop.entity";
import { CropPlan, CropPlanProgress, CropPlanVersion } from "../crop-planning/entities/plan.entities";
import { ClockService } from "../common/clock/clock.service";
import { checkedInWorkerIds } from "./worker-presence";
import { blockingIssues, holdMessage } from "./task-issues";
import { farmerWorkerIds } from "../worker-farmer-requests/farmer-worker-ids";

function normalizeTaskInput(task: Partial<CreateTaskDto | UpdateTaskDto>): any {
  const normalized: any = { ...task };

  if (task.taskName && !task.title) {
    normalized.title = task.taskName;
  } else if (task.title && !task.taskName) {
    normalized.taskName = task.title;
  }

  if (task.workerId && !normalized.assignedWorkers) {
    normalized.assignedWorkers = [task.workerId];
  }

  if (task.assignedTo && !normalized.assignedWorkers) {
    normalized.assignedWorkers = [task.assignedTo];
  }

  if (task.assignedTo && !normalized.workerId) {
    normalized.workerId = task.assignedTo;
  }

  if (task.dueDate && !task.deadline) {
    normalized.deadline = task.dueDate;
  } else if (task.deadline && !task.dueDate) {
    normalized.dueDate = task.deadline;
  }

  if (task.field && !task.location) {
    normalized.location = task.field;
  } else if (task.location && !task.field) {
    normalized.field = task.location;
  }

  if (normalized.desc && !normalized.description) {
    normalized.description = normalized.desc;
  } else if (normalized.description && !normalized.desc) {
    normalized.desc = normalized.description;
  }

  if (normalized.shortDesc && !normalized.description) {
    normalized.description = normalized.shortDesc;
  } else if (normalized.description && !normalized.shortDesc) {
    normalized.shortDesc = normalized.description;
  }

  if (normalized.instructions && !normalized.description) {
    normalized.description = normalized.instructions;
  }

  if (normalized.deadline)
    normalized.deadline = normalizeDate(normalized.deadline);
  if (normalized.dueDate)
    normalized.dueDate = normalizeDate(normalized.dueDate);

  return normalized;
}

@Injectable()
export class TasksService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TasksService.name);
  private expiryTimer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly tasksRepository: TasksRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
    private readonly notifications: NotificationsService,
    @Optional()
    @InjectRepository(User)
    private readonly users?: Repository<User>,
    @Optional()
    private readonly clock?: ClockService,
  ) {}

  onModuleInit(): void {
    this.expiryTimer = setInterval(() => {
      void this.expirePendingAssignments();
      void this.expireOverdueTasks();
    }, 15_000);
    this.expiryTimer.unref?.();
    void this.expirePendingAssignments();
    void this.expireOverdueTasks();
  }

  onModuleDestroy(): void {
    if (this.expiryTimer) clearInterval(this.expiryTimer);
  }

  private async expirePendingAssignments(): Promise<void> {
    try {
      const expired = await this.tasksRepository.findExpiredAssignments();
      for (const candidate of expired) {
        const task = await this.tasksRepository.expireAssignment(candidate.id);
        if (!task) continue;
        this.broadcastGateway.broadcastTaskChange("updated", task);
        await this.notifications.createForUsers([Number(task.createdBy)], {
          type: "task_assignment_expired",
          title: "Worker did not accept the task",
          body: `${task.title} was not accepted within 10 minutes. Assign it to another worker.`,
          link: "/farmer/tasks",
          dedupeKey: `task:${task.id}:acceptance-expired`,
        });
      }
    } catch (error) {
      this.logger.error(`Could not expire pending task assignments: ${(error as Error)?.message ?? error}`);
    }
  }

  private async expireOverdueTasks(): Promise<void> {
    try {
      const unfinished = await this.tasksRepository.markOverdueTasksUnfinished(
        this.clock?.today() ?? new Date().toISOString().slice(0, 10),
      );
      for (const task of unfinished) {
        this.broadcastGateway.broadcastTaskChange("updated", task);
        const workers = Array.from(
          new Set((task.assignedWorkers || []).map(Number).filter(Boolean)),
        );
        if (workers.length) {
          await this.notifications.createForUsers(workers, {
            type: "task_unfinished",
            title: "Task marked unfinished",
            body: `${task.title} was not marked as done before its deadline and is now unfinished.`,
            link: `/worker/tasks/${task.id}`,
            dedupeKey: `task:${task.id}:deadline:unfinished:worker`,
          });
        }
        if (task.createdBy) {
          await this.notifications.createForUsers([Number(task.createdBy)], {
            type: "task_unfinished",
            title: "Worker task unfinished",
            body: `${task.title} was not marked as done before its deadline.`,
            link: "/farmer/tasks",
            dedupeKey: `task:${task.id}:deadline:unfinished:farmer`,
          });
        }
      }
    } catch (error) {
      this.logger.error(
        `Could not mark overdue tasks unfinished: ${(error as Error)?.message ?? error}`,
      );
    }
  }

  async respondToAssignment(taskId: number, workerId: number, accepted: boolean): Promise<Task> {
    const updated = await this.tasksRepository.respondToAssignment(taskId, workerId, accepted);
    if (!updated) throw new BadRequestException("This assignment is no longer awaiting your response.");
    this.broadcastGateway.broadcastTaskChange("updated", updated);
    await this.notifications.createForUsers([Number(updated.createdBy)], {
      type: accepted ? "task_assignment_accepted" : "task_assignment_declined",
      title: accepted ? "Worker accepted the task" : "Worker declined the task",
      body: accepted
        ? `${updated.title} was accepted by worker #${workerId}.`
        : `${updated.title} was declined by worker #${workerId}. Assign it to another worker.`,
      link: "/farmer/tasks",
      dedupeKey: `task:${updated.id}:${accepted ? "accepted" : "declined"}:${workerId}`,
    });
    return updated;
  }

  private validateTaskPayload(dto: any, partial = false): void {
    assertText(dto.title || dto.taskName, "Task title", { required: !partial, min: 3, max: 120 });
    assertText(dto.description || dto.shortDesc, "Description", { max: 5000 });
    assertText(dto.detailedDescription, "Detailed description", { max: 5000 });
    assertText(dto.location, "Location", { max: 200 });
    assertIsoDate(dto.deadline, "Deadline");
    assertIsoDate(dto.dueDate, "Due date");
    assertText(dto.fieldSize, "Field size", { max: 100 }); // free-text field ("5 acres")
    assertNumber(dto.workerId, "Worker ID", { min: 1, max: 10_000_000 });
  }

  /**
   * A farmer's task must be work that belongs to an authorised crop plan.
   *
   * The frontend already restricts the form to confirmed-timeline activities,
   * but the API used to accept any title with no crop at all (and an arbitrary
   * `cropId` belonging to another farmer). This enforces the chain
   * Farm → Plot → Crop Plan → Plan Activity → Task before anything is written.
   *
   * Supervisors and admins manage the work queue and keep their existing rules;
   * a plan-backed task is still validated when they supply a crop.
   */
  private async assertFarmerTaskFollowsCropPlan(
    payload: any,
    farmerId: number,
    ignoreTaskId?: number,
  ): Promise<void> {
    const cropId = Number(payload.cropId);
    const activityId = payload.planActivityId === undefined || payload.planActivityId === null
      ? null
      : String(payload.planActivityId).trim();

    if (!Number.isInteger(cropId) || cropId <= 0) {
      throw new BadRequestException(
        "Select a crop-plan activity. A task must belong to one of your crop plans.",
      );
    }
    if (!activityId) {
      throw new BadRequestException(
        "Select the crop-plan activity this task executes.",
      );
    }
    if (!this.users) {
      throw new BadRequestException("The crop plan could not be verified.");
    }

    const crop = await this.users.manager.getRepository(Crop).findOne({
      where: { id: cropId },
    });
    if (!crop) {
      throw new BadRequestException("That crop does not exist.");
    }
    if (Number(crop.createdBy) !== Number(farmerId)) {
      throw new ForbiddenException(
        "That crop belongs to another farmer and cannot be used for your tasks.",
      );
    }
    if (!crop.planId) {
      throw new BadRequestException(
        "This crop is not linked to a crop plan. Create a crop plan and accept its timeline before assigning work.",
      );
    }

    const plan = await this.users.manager.getRepository(CropPlan).findOne({
      where: { id: Number(crop.planId) },
    });
    if (!plan) {
      throw new BadRequestException("The crop plan behind this crop no longer exists.");
    }
    if (Number(plan.farmerId) !== Number(farmerId)) {
      throw new ForbiddenException("That crop plan belongs to another farmer.");
    }
    if (plan.status !== "active") {
      throw new BadRequestException(
        `This crop plan is '${plan.status}'. Tasks can only be assigned while the plan is active.`,
      );
    }

    const versionId = Number(plan.acceptedVersionId ?? plan.currentVersionId ?? 0);
    const version = versionId
      ? await this.users.manager.getRepository(CropPlanVersion).findOne({ where: { id: versionId } })
      : null;
    const activities = Array.isArray(version?.activities) ? version.activities : [];
    const activity = activities.find((a: any) => String(a?.id) === activityId);
    if (!activity) {
      throw new BadRequestException(
        "That activity is not in the accepted timeline of this crop plan.",
      );
    }
    // A plan activity the farmer already recorded as completed in the plan's
    // progress ledger must not be handed out again.
    const progressRow = await this.users.manager
      .getRepository(CropPlanProgress)
      .findOne({ where: { planId: Number(plan.id), activityId } });
    if (progressRow?.completedAt) {
      throw new BadRequestException("That plan activity is already completed.");
    }

    // The scheduled date must sit inside the plan's own date range. Preparation
    // activities legitimately start before sowing, so the lower bound is the
    // earliest activity start, not the sowing date.
    const scheduled = payload.deadline || payload.dueDate;
    if (scheduled) {
      const earliest = activities
        .map((a: any) => a?.start)
        .filter((d: any) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))
        .sort()[0];
      const latest = [plan.harvestDate, ...activities.map((a: any) => a?.end)]
        .filter((d: any) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))
        .sort()
        .pop();
      if (earliest && String(scheduled) < earliest) {
        throw new BadRequestException(
          `The scheduled date ${scheduled} is before this plan starts (${earliest}).`,
        );
      }
      if (latest && String(scheduled) > latest) {
        throw new BadRequestException(
          `The scheduled date ${scheduled} is after this plan's harvest (${latest}).`,
        );
      }
    }

    // One open task per plan activity: assigning the same activity twice to the
    // same worker is always a duplicate, and a duplicate activity row splits the
    // completion record across two tasks.
    const existingQb = this.users.manager
      .getRepository(Task)
      .createQueryBuilder("t")
      .where("t.crop_id = :cropId", { cropId })
      .andWhere("t.plan_activity_id = :activityId", { activityId })
      .andWhere("t.status NOT IN (:...closed)", {
        closed: [TaskStatus.CANCELLED, TaskStatus.COMPLETED],
      });
    if (ignoreTaskId) existingQb.andWhere("t.id <> :ignoreTaskId", { ignoreTaskId });
    const existing = await existingQb.getCount();
    if (existing > 0) {
      throw new BadRequestException(
        "This plan activity already has an open task. Finish or cancel it before assigning it again.",
      );
    }

    // Persist the resolved linkage so the row is self-describing afterwards.
    payload.planActivityId = activityId;
  }

  private async assertFarmerCanAssignWorkers(
    payload: any,
    farmerId: number,
    alreadyAssigned: number[] = [],
  ): Promise<void> {
    const rawIds = payload.assignedWorkers ?? payload.workerId ?? payload.assignedTo;
    if (rawIds === undefined || rawIds === null) return;
    const requestedIds = (Array.isArray(rawIds) ? rawIds : [rawIds]).map(Number);
    if (!requestedIds.length) return;
    if (requestedIds.some((id) => !Number.isInteger(id) || id <= 0)) {
      throw new BadRequestException("Worker IDs must be positive integers.");
    }
    if (!this.users) {
      throw new BadRequestException("Worker assignment could not be verified.");
    }

    const workers = await this.users.find({
      where: { id: In(requestedIds), role: UserRole.WORKER },
    });
    const authorizedIds = new Set(
      await farmerWorkerIds(this.users.manager, farmerId),
    );
    if (requestedIds.some((id) => !authorizedIds.has(Number(id)))) {
      throw new ForbiddenException("You can only assign tasks to your own workers.");
    }

    // A task can be given only to a worker who is present: checked in today
    // and not checked out. Workers already on the task keep it.
    const newIds = requestedIds.filter((id) => !alreadyAssigned.map(Number).includes(id));
    if (!newIds.length) return;
    const today = this.clock?.today() ?? new Date().toISOString().slice(0, 10);
    const present = await checkedInWorkerIds((sql, params) => this.users!.query(sql, params), farmerId, today);
    const absent = workers.filter((w) => newIds.includes(Number(w.id)) && !present.has(Number(w.id)));
    if (absent.length) {
      throw new BadRequestException(
        `${absent.map((w) => w.name || `Worker #${w.id}`).join(", ")} is not checked in today. ` +
          "You can assign a task only to a worker who is checked in.",
      );
    }
  }

  async createTask(
    dto: CreateTaskDto,
    creatorId?: number,
    role?: UserRole,
  ): Promise<Task> {
    // The inspection link is created only by the accept path (createTaskWithin
    // inside the respond transaction). Accepting it here would let a client
    // pre-create or steal a request's single task slot.
    if ((dto as any).inspectionRequestId !== undefined) {
      throw new BadRequestException(
        "inspectionRequestId is managed by the server and cannot be set when creating a task.",
      );
    }
    if (dto.status === TaskStatus.UNFINISHED) {
      throw new BadRequestException(
        "Tasks can only become unfinished after their deadline passes.",
      );
    }
    const normalizedDto = normalizeTaskInput(dto);
    this.validateTaskPayload({ ...normalizedDto, ...dto } as any);
    if (role === UserRole.FARMER && creatorId) {
      await this.assertFarmerTaskFollowsCropPlan(normalizedDto, creatorId);
      await this.assertFarmerCanAssignWorkers(normalizedDto, creatorId);
    } else if (role !== UserRole.ADMIN) {
      // Non-farmer creators (supervisors) may keep unassigned to-dos, but work
      // sent to a worker must belong to a crop plan so the worker's schedule
      // is always traceable to a plan.
      const requested = normalizedDto.assignedWorkers ?? normalizedDto.workerId ?? normalizedDto.assignedTo;
      const ids = (Array.isArray(requested) ? requested : [requested]).map(Number).filter(Boolean);
      if (ids.length && (normalizedDto.cropId == null || normalizedDto.planActivityId == null)) {
        throw new BadRequestException(
          "A task assigned to a worker must belong to a crop-plan activity.",
        );
      }
    }
    const task = await this.tasksRepository.create(normalizedDto, creatorId);
    this.broadcastGateway.broadcastTaskChange("created", task);
    const assigned = (task.assignedWorkers || []).map(Number);
    if (assigned.length) {
      await this.notifications.createForUsers(assigned, {
        type: "task_assigned",
        title: "New task assigned",
        body: `${task.title}${task.deadline ? ` · due ${task.deadline}` : ""}`,
        link: "/worker/schedule",
        dedupeKey: `task:${task.id}:assigned`,
      });
    }
    return task;
  }

  /**
   * Pure-DB task creation that joins the caller's transaction. Used by
   * InspectionRequestService.respond so the status change and the "Farm
   * Inspection" task commit (or roll back) together.
   */
  async createTaskWithin(
    manager: EntityManager,
    dto: CreateTaskDto,
    creatorId?: number,
  ): Promise<Task> {
    const normalizedDto = normalizeTaskInput(dto);
    this.validateTaskPayload({ ...normalizedDto, ...dto } as any);
    return this.tasksRepository.createWithin(manager, normalizedDto, creatorId);
  }

  async getAllTasks(userId?: number, role?: UserRole): Promise<Task[]> {
    return this.tasksRepository.findAll(userId, role);
  }

  async getTaskById(
    id: number,
    userId?: number,
    role?: UserRole,
  ): Promise<Task> {
    const task = await this.tasksRepository.findById(id);
    if (!task) throw new NotFoundException(`Task #${id} not found`);

    // Admin-family roles and supervisors may read any task (they manage the
    // work queue); every other role must own the task or be assigned to it.
    // Without this branch a worker could read any task id.
    if (!this.canSeeAllTasks(role)) {
      const uid = Number(userId);
      const canView =
        Number(task.createdBy) === uid ||
        (task.assignedWorkers || []).map(Number).includes(uid);
      if (!canView) {
        throw new ForbiddenException("You can only view your own tasks");
      }
    }

    return this.withHolds(task);
  }

  /** Mirrors TasksRepository's role-wide read scope. */
  private canSeeAllTasks(role?: UserRole): boolean {
    return (
      role === UserRole.ADMIN ||
      role === UserRole.SUPERVISOR ||
      role === UserRole.SUPERUSER ||
      role === UserRole.ADMIN1 ||
      role === UserRole.ADMIN2 ||
      role === UserRole.ADMIN3 ||
      role === UserRole.OPERATIONS_ADMIN
    );
  }

  async getTasksPaged(
    userId: number | undefined,
    role: UserRole | undefined,
    opts: { page: number; limit: number; q?: string; status?: string },
  ) {
    const result = await this.tasksRepository.findPaged(userId, role, opts);
    const page = Math.max(1, Number(opts.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(opts.limit) || 20));
    return {
      items: result.items,
      total: result.total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(result.total / limit)),
      stats: result.stats,
    };
  }

  async getTasksByStatus(
    status: TaskStatus,
    userId?: number,
    role?: UserRole,
  ): Promise<Task[]> {
    // Scope through the same ownership rule as the list endpoint: an
    // unfiltered repository read leaked every farm's tasks to any caller.
    const tasks = await this.getAllTasks(userId, role);
    return tasks.filter((task) => String(task.status) === String(status));
  }

  async getTasksByPriority(
    priority: TaskPriority,
    userId?: number,
    role?: UserRole,
  ): Promise<Task[]> {
    const tasks = await this.getAllTasks(userId, role);
    return tasks.filter((task) => String(task.priority) === String(priority));
  }

  async getWorkerTasks(
    workerId: number,
    userId?: number,
    role?: UserRole,
  ): Promise<Task[]> {
    const tasks = await this.getAllTasks(userId, role);
    return this.withHolds(
      tasks.filter((task) =>
        (Array.isArray(task.assignedWorkers) ? task.assignedWorkers : []).some(
          (assigned: any) => Number(assigned?.id ?? assigned) === Number(workerId),
        ),
      ),
    );
  }

  async getTaskByInspectionRequestId(
    inspectionRequestId: number,
  ): Promise<Task | null> {
    return this.tasksRepository.findByInspectionRequestId(inspectionRequestId);
  }

  async updateTask(
    id: number,
    dto: UpdateTaskDto,
    userId?: number,
    role?: UserRole,
  ): Promise<Task> {
    this.validateTaskPayload(dto as any, true);
    const existingTask = await this.tasksRepository.findById(id);
    if (!existingTask) throw new NotFoundException(`Task #${id} not found`);

    if (
      role !== UserRole.ADMIN &&
      role !== UserRole.SUPERVISOR &&
      existingTask.createdBy !== userId
    ) {
      throw new ForbiddenException("You can only update your own tasks");
    }

    const normalizedDto = normalizeTaskInput(dto);
    if (
      dto.status === TaskStatus.UNFINISHED &&
      existingTask.status !== TaskStatus.UNFINISHED
    ) {
      throw new BadRequestException(
        "Tasks can only become unfinished after their deadline passes.",
      );
    }

    const assigningWorkers = ["assignedWorkers", "workerId", "assignedTo"].some((key) =>
      Object.prototype.hasOwnProperty.call(dto, key),
    );
    if (role === UserRole.FARMER && userId) {
      // Assignment and re-linking must satisfy the same crop-plan rule as
      // creation: an existing task cannot be moved to another farmer's crop,
      // and a legacy task cannot gain workers without plan context.
      const effective = {
        ...normalizedDto,
        cropId: dto.cropId !== undefined ? dto.cropId : existingTask.cropId,
        planActivityId:
          dto.planActivityId !== undefined ? dto.planActivityId : existingTask.planActivityId,
      };
      await this.assertFarmerTaskFollowsCropPlan(effective, userId, existingTask.id);
      await this.assertFarmerCanAssignWorkers(normalizedDto, userId, (existingTask.assignedWorkers || []).map(Number));
      if (assigningWorkers) {
        const requestedWorkers =
          normalizedDto.assignedWorkers ??
          normalizedDto.workerId ??
          normalizedDto.assignedTo;
        const requestedIds = (Array.isArray(requestedWorkers)
          ? requestedWorkers
          : requestedWorkers == null
            ? []
            : [requestedWorkers])
          .map((worker: any) => Number(worker?.id ?? worker))
          .filter((workerId: number) => Number.isFinite(workerId) && workerId > 0)
          .sort((a: number, b: number) => a - b);
        const currentIds = (existingTask.assignedWorkers || [])
          .map((worker: any) => Number(worker?.id ?? worker))
          .filter((workerId: number) => Number.isFinite(workerId) && workerId > 0)
          .sort((a: number, b: number) => a - b);
        const assignmentsChanged =
          JSON.stringify(requestedIds) !== JSON.stringify(currentIds);

        if (
          assignmentsChanged &&
          [TaskStatus.COMPLETED, TaskStatus.CANCELLED].includes(existingTask.status)
        ) {
          throw new BadRequestException(
            "Completed and cancelled tasks cannot be reassigned.",
          );
        }
        if (
          assignmentsChanged &&
          existingTask.status === TaskStatus.UNFINISHED
        ) {
          const newDeadline = assertIsoDate(
            normalizedDto.deadline ?? normalizedDto.dueDate ?? existingTask.deadline,
            "Deadline",
            { required: true },
          )!;
          const today = this.clock?.today() ?? new Date().toISOString().slice(0, 10);
          if (newDeadline < today) {
            throw new BadRequestException(
              "Set a new deadline on or after today before reassigning this task.",
            );
          }
        }
      }
      normalizedDto.cropId = effective.cropId;
      normalizedDto.planActivityId = effective.planActivityId;
    } else if (
      assigningWorkers &&
      role !== UserRole.ADMIN &&
      (existingTask.cropId == null || existingTask.planActivityId == null)
    ) {
      // A supervisor (or any non-farmer) must not be able to park unrelated
      // work on a worker either: giving a task to a worker requires the task
      // to already belong to a crop plan. Unassigned to-dos stay allowed.
      const requested = normalizedDto.assignedWorkers ?? normalizedDto.workerId ?? normalizedDto.assignedTo;
      const ids = (Array.isArray(requested) ? requested : [requested]).map(Number).filter(Boolean);
      if (ids.length) {
        throw new BadRequestException(
          "This task is not linked to a crop plan, so it cannot be assigned to a worker. "
            + "Create the task from a crop-plan activity instead.",
        );
      }
    }

    // `inspectionRequestId` is server-owned: it is the link the completion
    // propagation and the one-task-per-request index depend on. A client write
    // could detach a task from its request or steal another request's slot.
    if ((dto as any).inspectionRequestId !== undefined) {
      throw new BadRequestException(
        "inspectionRequestId is managed by the server and cannot be changed.",
      );
    }
    // A request-backed task's status is part of the inspection lifecycle: PUT
    // used to accept `status` and could complete (or reopen) an inspection task
    // while bypassing the request propagation. Status changes must go through
    // PATCH /tasks/:id/status, which owns those transitions.
    if (
      (dto as any).status !== undefined &&
      existingTask.inspectionRequestId &&
      String((dto as any).status) !== String(existingTask.status)
    ) {
      throw new BadRequestException(
        "Use the task status endpoint for inspection tasks; their status follows the inspection request.",
      );
    }
    // Ordinary tasks keep the legacy behaviour of the farmer edit modal (it
    // sends `status` with the other fields); only the server-owned link and a
    // request-backed task's status are stripped.
    if (existingTask.inspectionRequestId) {
      delete normalizedDto.status;
    }
    delete normalizedDto.inspectionRequestId;

    const task = await this.tasksRepository.update(id, normalizedDto);
    this.broadcastGateway.broadcastTaskChange("updated", task);
    const updateKey = `task:${task.id}:updated:${new Date(task.updatedAt || Date.now()).toISOString()}`;
    const workers = Array.from(
      new Set((task.assignedWorkers || []).map(Number).filter(Boolean)),
    ).filter((id) => id !== Number(userId));
    const owners = Array.from(
      new Set([Number(task.createdBy)].filter(Boolean)),
    ).filter((id) => id !== Number(userId));
    if (workers.length) {
      await this.notifications.createForUsers(workers, {
        type: "task_updated",
        title: "Task updated",
        body: `${task.title} was updated.`,
        link: "/worker/schedule",
        dedupeKey: `${updateKey}:worker`,
      });
    }
    if (owners.length) {
      await this.notifications.createForUsers(owners, {
        type: "task_updated",
        title: "Task updated",
        body: `${task.title} was updated.`,
        link: "/farmer/tasks",
        dedupeKey: `${updateKey}:farmer`,
      });
    }
    return task;
  }

  /** Attaches the open issue (if any) that puts each task on hold. */
  private async withHolds<T extends Task | Task[]>(tasks: T): Promise<T> {
    const list = (Array.isArray(tasks) ? tasks : [tasks]) as Task[];
    if (!this.users || !list.length) return tasks;
    const holds = await blockingIssues((sql, p) => this.users!.query(sql, p), list.map((t) => Number(t.id)));
    for (const task of list) (task as any).blockingIssue = holds.get(Number(task.id)) ?? null;
    return tasks;
  }

  /** A worker cannot move a task forward while an issue about it is open. */
  private async assertNotOnHold(taskId: number): Promise<void> {
    if (!this.users) return;
    const hold = (await blockingIssues((sql, p) => this.users!.query(sql, p), [Number(taskId)])).get(Number(taskId));
    if (hold) throw new BadRequestException(holdMessage(hold));
  }

  async updateTaskStatus(
    id: number,
    status: TaskStatus,
    userId?: number,
    role?: UserRole,
    progress?: number,
    startLocation?: TaskStartLocationDto,
  ): Promise<Task> {
    const existingTask = await this.tasksRepository.findById(id);
    if (!existingTask) throw new NotFoundException(`Task #${id} not found`);
    if (role === UserRole.WORKER) await this.assertNotOnHold(id);
    if (status === TaskStatus.UNFINISHED) {
      throw new BadRequestException(
        "Tasks are marked unfinished automatically after their deadline.",
      );
    }

    // A request-backed task's status is owned by the inspection lifecycle: a
    // completed inspection task must never be reopened, and a task can never
    // outlive the completed request it closed.
    if (existingTask.inspectionRequestId) {
      const requestStatus = await this.tasksRepository.findInspectionRequestStatus(
        Number(existingTask.inspectionRequestId),
      );
      if (
        existingTask.status === TaskStatus.COMPLETED &&
        status !== TaskStatus.COMPLETED
      ) {
        throw new BadRequestException(
          "Completed inspection tasks cannot be reopened.",
        );
      }
      if (requestStatus === "completed" && status !== TaskStatus.COMPLETED) {
        throw new BadRequestException(
          "This inspection request is completed; its task cannot be reopened.",
        );
      }
      // Cancelling through the status endpoint is a second cancel door that
      // would strand the request in `accepted` (the request has no cancelled
      // state). Request deletion is the only supported cancellation.
      if (status === TaskStatus.CANCELLED) {
        throw new BadRequestException(
          "Cancel the inspection request instead; its task is cancelled with it.",
        );
      }
    }

    if (
      role !== UserRole.ADMIN &&
      role !== UserRole.SUPERVISOR &&
      existingTask.createdBy !== userId &&
      !existingTask.assignedWorkers?.includes(userId)
    ) {
      throw new ForbiddenException("You can only update tasks assigned to you");
    }

    // Cancelled is a terminal state: a cancelled task is part of the work
    // history and cannot be restarted, completed or reopened by anyone except
    // an admin restoring it deliberately.
    if (existingTask.status === TaskStatus.CANCELLED && role !== UserRole.ADMIN) {
      throw new BadRequestException(
        "This task is cancelled and cannot be changed. Assign a new task instead.",
      );
    }

    // Workers can't close a task themselves: "done" goes to the farmer for review.
    if (role === UserRole.WORKER) {
      if (status === TaskStatus.IN_PROGRESS && existingTask.acceptanceStatus === "awaiting") {
        throw new BadRequestException("Accept this assignment before starting the task.");
      }
      if (
        status === TaskStatus.IN_PROGRESS &&
        existingTask.status === TaskStatus.PENDING &&
        existingTask.acceptanceDeadline &&
        new Date(existingTask.acceptanceDeadline).getTime() <= Date.now()
      ) {
        throw new BadRequestException(
          "The 10-minute acceptance window has expired. Ask your farmer to assign this task again.",
        );
      }
      if (status === TaskStatus.COMPLETED || status === TaskStatus.PENDING_REVIEW) {
        throw new BadRequestException(
          "Request an inspection — your farmer marks the task completed.",
        );
      }
      if (existingTask.status === TaskStatus.PENDING_REVIEW) {
        throw new BadRequestException(
          "This task is waiting for your farmer's inspection.",
        );
      }
      if (existingTask.status === TaskStatus.COMPLETED) {
        throw new BadRequestException("This task is already completed.");
      }
      if (existingTask.status === TaskStatus.UNFINISHED) {
        throw new BadRequestException("This task is unfinished because its deadline passed.");
      }
    }

    const workerStartingTask =
      role === UserRole.WORKER &&
      status === TaskStatus.IN_PROGRESS &&
      existingTask.status === TaskStatus.PENDING;
    if (workerStartingTask && !startLocation) {
      throw new BadRequestException(
        "Location access is required to record where this task starts.",
      );
    }
    if (startLocation && !workerStartingTask) {
      throw new BadRequestException(
        "Start location can only be recorded when a worker starts a pending task.",
      );
    }

    const patch: any = { status };
    if (workerStartingTask && startLocation) {
      patch.startedAt = new Date();
      patch.startLocation = startLocation;
    }
    if (progress !== undefined && progress !== null && !Number.isNaN(Number(progress))) {
      patch.progress = Math.max(0, Math.min(100, Number(progress)));
    }

    // Completing a task that came from an inspection request closes the
    // request in the same transaction (only from `accepted`; re-completing is
    // a no-op). Everything else takes the unchanged path.
    let completedRequest: InspectionRequest | null = null;
    let task: Task;
    if (status === TaskStatus.COMPLETED && existingTask.inspectionRequestId) {
      const outcome =
        await this.tasksRepository.updateWithInspectionRequestCompletion(
          id,
          patch,
        );
      task = outcome.task;
      completedRequest = outcome.completedRequest;
    } else {
      task = await this.tasksRepository.update(id, patch);
    }
    this.broadcastGateway.broadcastTaskChange("updated", task);
    const completed = status === TaskStatus.COMPLETED;
    const cancelled = status === TaskStatus.CANCELLED;
    const event = completed ? "task_completed" : cancelled ? "task_cancelled" : "task_status_changed";
    const title = completed
      ? "Task completed"
      : cancelled
        ? "Task cancelled"
        : "Task status updated";
    const body = `${task.title} is now ${String(status).replace(/_/g, " ")}.`;
    const statusKey = `task:${task.id}:status:${status}`;
    const workers = Array.from(
      new Set((task.assignedWorkers || []).map(Number).filter(Boolean)),
    ).filter((id) => id !== Number(userId));
    const owners = Array.from(
      new Set([Number(task.createdBy)].filter(Boolean)),
    ).filter((id) => id !== Number(userId));
    if (workers.length) {
      await this.notifications.createForUsers(workers, {
        type: event, title, body, link: "/worker/schedule",
        dedupeKey: `${statusKey}:worker`,
      });
    }
    if (owners.length) {
      await this.notifications.createForUsers(owners, {
        type: event, title, body, link: "/farmer/tasks",
        dedupeKey: `${statusKey}:farmer`,
      });
    }
    if (completedRequest) {
      // A notification failure must never 500 an already-committed decision.
      try {
        await this.notifications.createForUsers([completedRequest.farmerId], {
          type: "inspection_completed",
          title: "Inspection completed",
          body: `Your inspection request${
            completedRequest.farmName ? ` for ${completedRequest.farmName}` : ""
          } has been completed.`,
          link: "/farmer/inspections",
          dedupeKey: `inspection_request:${completedRequest.id}:completed:farmer`,
        });
      } catch (error) {
        this.logger.warn(
          `Failed to persist 'inspection_completed' notification: ${
            (error as Error)?.message ?? error
          }`,
        );
      }
    }
    if (completed && !completedRequest) {
      await this.notifyTaskRatingRequests(task);
    }
    return task;
  }

  /**
   * Ask both sides of a completed worker task to rate each other. One request
   * per worker, deduplicated so repeat completions never double-notify.
   */
  private async notifyTaskRatingRequests(task: Task): Promise<void> {
    const workerIds = Array.from(
      new Set((task.assignedWorkers || []).map(Number).filter(Boolean)),
    );
    if (!workerIds.length) return;
    const farmerId = Number(task.createdBy) || null;
    for (const workerId of workerIds) {
      try {
        if (farmerId) {
          await this.notifications.createForUsers([farmerId], {
            type: "rating_request",
            title: "Rate your worker",
            body: `${task.title} is complete. Share how the worker did.`,
            link: `/farmer/ratings?task=${task.id}&type=farmer_to_worker&worker=${workerId}`,
            dedupeKey: `rating:req:task:${task.id}:farmer:${workerId}`,
          });
        }
        await this.notifications.createForUsers([workerId], {
          type: "rating_request",
          title: "Rate your farmer",
          body: `${task.title} is complete. Share your experience working with the farmer.`,
          link: `/worker/ratings?task=${task.id}&type=worker_to_farmer`,
          dedupeKey: `rating:req:task:${task.id}:worker:${workerId}`,
        });
      } catch (error) {
        this.logger.warn(
          `Failed to persist task rating request notifications: ${
            (error as Error)?.message ?? error
          }`,
        );
      }
    }
  }

  /** Worker says an assigned task is done and asks the farmer to inspect it. */
  async submitForReview(
    id: number,
    userId: number,
    body: { note?: string },
  ): Promise<Task> {
    const task = await this.tasksRepository.findById(id);
    if (!task) throw new NotFoundException(`Task #${id} not found`);
    if (!task.assignedWorkers?.map(Number).includes(Number(userId))) {
      throw new ForbiddenException("You can only submit tasks assigned to you");
    }
    await this.assertNotOnHold(id);
    if (task.status === TaskStatus.PENDING_REVIEW) {
      throw new BadRequestException("This task is already waiting for inspection.");
    }
    if (
      task.status === TaskStatus.COMPLETED ||
      task.status === TaskStatus.CANCELLED ||
      task.status === TaskStatus.UNFINISHED
    ) {
      throw new BadRequestException(`This task is already ${task.status}.`);
    }
    const today = this.clock?.today() ?? new Date().toISOString().slice(0, 10);
    if (task.deadline && task.deadline < today) {
      throw new BadRequestException("The deadline passed; this task is unfinished.");
    }
    if (task.status !== TaskStatus.IN_PROGRESS) {
      throw new BadRequestException("Start the task before submitting it for inspection.");
    }
    if (Number(task.progress) < 100) {
      throw new BadRequestException("Save task progress at 100% before marking it done.");
    }

    const note = String(body?.note ?? "").trim();
    if (note.length > 1000) {
      throw new BadRequestException("Note must be at most 1000 characters");
    }

    const updated = await this.tasksRepository.submitTaskForReview(
      id,
      {
        status: TaskStatus.PENDING_REVIEW,
        progress: 100,
        completionReport: {
          submittedBy: Number(userId),
          submittedAt: new Date().toISOString(),
          note: note || undefined,
        },
      },
      today,
    );
    if (!updated) {
      throw new BadRequestException(
        "This task changed or passed its deadline before it could be submitted.",
      );
    }
    this.broadcastGateway.broadcastTaskChange("updated", updated);
    await this.notifications.createForUsers([Number(updated.createdBy)], {
      type: "task_ready_for_review",
      title: "Task ready for inspection",
      body: `${updated.title} was submitted by the worker.`,
      link: "/farmer/tasks",
      dedupeKey: `task:${updated.id}:review:${(updated.completionReport as any)?.submittedAt}`,
    });
    return updated;
  }

  /**
   * Farmer (task owner) inspects the work in person, then approves it (with
   * optional inspection notes) or sends it back with what still needs doing.
   */
  async reviewTask(
    id: number,
    userId: number,
    role: UserRole,
    body: { decision: "approve" | "send-back"; reason?: string },
  ): Promise<Task> {
    const task = await this.tasksRepository.findById(id);
    if (!task) throw new NotFoundException(`Task #${id} not found`);
    if (
      role !== UserRole.ADMIN &&
      role !== UserRole.SUPERVISOR &&
      Number(task.createdBy) !== Number(userId)
    ) {
      throw new ForbiddenException("Only the farmer who created this task can inspect it");
    }
    // Completed ordinary tasks can still be reopened by the farmer when the
    // work turns out to be wrong; anything else must be awaiting inspection.
    const alreadyCompleted = task.status === TaskStatus.COMPLETED;
    if (!alreadyCompleted && task.status !== TaskStatus.PENDING_REVIEW) {
      throw new BadRequestException("This task is not waiting for inspection.");
    }
    const decision = body?.decision;
    if (decision !== "approve" && decision !== "send-back") {
      throw new BadRequestException('Decision must be "approve" or "send-back"');
    }
    if (alreadyCompleted) {
      if (decision === "approve") {
        throw new BadRequestException("This task is already completed.");
      }
      if (task.inspectionRequestId) {
        throw new BadRequestException(
          "Completed inspection tasks cannot be reopened.",
        );
      }
    }
    const reason = String(body?.reason ?? "").trim();
    if (decision === "send-back" && !reason) {
      throw new BadRequestException("Tell the worker what still needs doing.");
    }
    if (reason.length > 1000) {
      throw new BadRequestException("Reason must be at most 1000 characters");
    }

    const approved = decision === "approve";
    const patch: any = {
      status: approved ? TaskStatus.COMPLETED : TaskStatus.IN_PROGRESS,
      ...(approved ? {} : { progress: 50 }),
      completionReport: {
        ...(task.completionReport || {}),
        reviewedBy: Number(userId),
        reviewedAt: new Date().toISOString(),
        decision: approved ? "approved" : "sent-back",
        reviewReason: reason || undefined,
      },
    };
    // Approving a request-backed task completes the request in the same
    // transaction; the plain repository update used to leave the request
    // `accepted` with a completed task (an undeletable, inconsistent pair).
    let completedRequest: InspectionRequest | null = null;
    let updated: Task;
    if (approved && task.inspectionRequestId) {
      const outcome =
        await this.tasksRepository.updateWithInspectionRequestCompletion(
          id,
          patch,
        );
      updated = outcome.task;
      completedRequest = outcome.completedRequest;
    } else {
      updated = await this.tasksRepository.update(id, patch);
    }
    this.broadcastGateway.broadcastTaskChange("updated", updated);
    if (updated.assignedWorkers?.length) {
      await this.notifications.createForUsers(
        updated.assignedWorkers.map(Number),
        {
          type: approved ? "task_completed" : "task_changes_requested",
          title: approved ? "Task approved" : "Task sent back",
          body: approved
            ? `${updated.title} was approved.`
            : `${updated.title}: ${reason}`,
          link: "/worker/schedule",
          dedupeKey: `task:${updated.id}:reviewed:${(updated.completionReport as any)?.reviewedAt}`,
        },
      );
    }
    if (completedRequest) {
      try {
        await this.notifications.createForUsers([completedRequest.farmerId], {
          type: "inspection_completed",
          title: "Inspection completed",
          body: `Your inspection request${
            completedRequest.farmName ? ` for ${completedRequest.farmName}` : ""
          } has been completed.`,
          link: "/farmer/inspections",
          dedupeKey: `inspection_request:${completedRequest.id}:completed:farmer`,
        });
      } catch (error) {
        this.logger.warn(
          `Failed to persist 'inspection_completed' notification: ${
            (error as Error)?.message ?? error
          }`,
        );
      }
    }
    if (approved && !completedRequest) {
      await this.notifyTaskRatingRequests(updated);
    }
    return updated;
  }

  async cancelTask(
    id: number,
    userId?: number,
    role?: UserRole,
    reason?: string,
  ): Promise<Task> {
    const task = await this.tasksRepository.findById(id);
    if (!task) throw new NotFoundException(`Task #${id} not found`);
    if (
      role !== UserRole.ADMIN &&
      role !== UserRole.SUPERVISOR &&
      Number(task.createdBy) !== Number(userId)
    ) {
      throw new ForbiddenException("You can only cancel your own tasks");
    }
    if (task.status === TaskStatus.CANCELLED) {
      throw new BadRequestException("This task is already cancelled.");
    }
    if (task.inspectionRequestId) {
      throw new BadRequestException(
        "Cancel the inspection request instead; its task is cancelled with it.",
      );
    }
    if (task.status === TaskStatus.COMPLETED) {
      throw new BadRequestException(
        "Completed tasks cannot be cancelled; they are part of the work history.",
      );
    }
    const cleanReason = String(reason || "").trim().slice(0, 1000);
    const updated = await this.tasksRepository.update(id, {
      status: TaskStatus.CANCELLED,
      completionReport: {
        ...((task as any).completionReport || {}),
        cancelledBy: Number(userId) || null,
        cancelledAt: new Date().toISOString(),
        cancelReason: cleanReason || undefined,
      },
    } as any);
    this.broadcastGateway.broadcastTaskChange("updated", updated);
    const workers = Array.from(
      new Set((updated.assignedWorkers || []).map(Number).filter(Boolean)),
    ).filter((id) => id !== Number(userId));
    const owners = Array.from(
      new Set([Number(updated.createdBy)].filter(Boolean)),
    ).filter((id) => id !== Number(userId));
    if (workers.length) {
      await this.notifications.createForUsers(workers, {
        type: "task_cancelled",
        title: "Task cancelled",
        body: cleanReason ? `${updated.title}: ${cleanReason}` : `${updated.title} was cancelled.`,
        link: "/worker/schedule",
        dedupeKey: `task:${updated.id}:cancelled:worker`,
      });
    }
    if (owners.length) {
      await this.notifications.createForUsers(owners, {
        type: "task_cancelled",
        title: "Task cancelled",
        body: cleanReason ? `${updated.title}: ${cleanReason}` : `${updated.title} was cancelled.`,
        link: "/farmer/tasks",
        dedupeKey: `task:${updated.id}:cancelled:farmer`,
      });
    }
    return updated;
  }

  async deleteTask(
    id: number,
    userId?: number,
    role?: UserRole,
  ): Promise<boolean> {
    const existingTask = await this.tasksRepository.findById(id);
    if (!existingTask) throw new NotFoundException(`Task #${id} not found`);

    if (role !== UserRole.ADMIN && existingTask.createdBy !== userId) {
      throw new ForbiddenException("You can only delete your own tasks");
    }

    if (existingTask.inspectionRequestId) {
      throw new BadRequestException(
        "Delete the inspection request instead; its task is cancelled with it.",
      );
    }

    const result = await this.tasksRepository.delete(id);
    if (result) {
      this.broadcastGateway.broadcastTaskChange("deleted", { id });
    }
    return result;
  }
}
