import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, In, Repository } from "typeorm";
import { Task, TaskWorker, TaskStatus, TaskPriority } from "./entities/task.entity";
import { CreateTaskDto } from "./dto/create-task.dto";
import { UpdateTaskDto } from "./dto/update-task.dto";
import { UserRole } from "../common/enums/role.enum";
import {
  InspectionRequest,
  RequestStatus,
} from "../inspections/entities/inspection-request.entity";

function workerIds(value: any): number[] {
  if (Array.isArray(value)) {
    return value.map(Number).filter((n) => Number.isFinite(n) && n > 0);
  }
  if (typeof value === "string" && value.trim()) {
    return value
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
  }
  return [];
}

@Injectable()
export class TasksRepository {
  constructor(
    @InjectRepository(Task)
    private readonly repository: Repository<Task>,
    @InjectRepository(TaskWorker)
    private readonly taskWorkers: Repository<TaskWorker>,
    @InjectRepository(InspectionRequest)
    private readonly inspectionRequests: Repository<InspectionRequest>,
  ) {}

  private async hydrate(tasks: Task[]): Promise<Task[]> {
    if (!tasks.length) return [];
    const ids = tasks.map((t) => t.id);
    const links = await this.taskWorkers.find({ where: { taskId: In(ids) } });
    const byTask = new Map<number, number[]>();
    for (const link of links) {
      const list = byTask.get(Number(link.taskId)) || [];
      list.push(Number(link.workerId));
      byTask.set(Number(link.taskId), list);
    }
    for (const task of tasks) {
      (task as any).assignedWorkers = byTask.get(Number(task.id)) || [];
    }
    return tasks;
  }

  /** Admin-family roles read the whole task table (Superuser used to fall
   *  through to the "own tasks" scope and silently saw nothing). */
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

  async findAll(userId?: number, role?: UserRole): Promise<Task[]> {
    if (this.canSeeAllTasks(role)) {
      return this.hydrate(
        await this.repository.find({ order: { createdAt: "DESC" } }),
      );
    }
    if (!userId) return [];
    const tasks = await this.repository
      .createQueryBuilder("t")
      .where("t.created_by = :userId", { userId })
      .orWhere(
        "EXISTS (SELECT 1 FROM task_workers tw WHERE tw.task_id = t.id AND tw.worker_id = :userId)",
        { userId },
      )
      .orderBy("t.created_at", "DESC")
      .getMany();
    return this.hydrate(tasks);
  }

  async findPaged(
    userId: number | undefined,
    role: UserRole | undefined,
    opts: { page: number; limit: number; q?: string; status?: string },
  ): Promise<{ items: Task[]; total: number; stats: Record<string, number> }> {
    const page = Math.max(1, Number(opts.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(opts.limit) || 20));
    const base = this.repository.createQueryBuilder("t");
    if (!this.canSeeAllTasks(role)) {
      if (!userId) return { items: [], total: 0, stats: {} };
      base.where(
        "(t.created_by = :userId OR EXISTS (SELECT 1 FROM task_workers tw WHERE tw.task_id = t.id AND tw.worker_id = :userId))",
        { userId },
      );
    }
    const statsQb = base.clone();
    const statsRows = await statsQb
      .select("t.status", "status")
      .addSelect("COUNT(*)", "count")
      .groupBy("t.status")
      .getRawMany();
    const stats: Record<string, number> = {};
    for (const row of statsRows) stats[row.status] = Number(row.count) || 0;

    if (opts.status) base.andWhere("t.status = :status", { status: opts.status });
    if (opts.q) {
      base.andWhere(
        "(t.title ILIKE :q OR t.description ILIKE :q OR t.detailed_description ILIKE :q)",
        { q: `%${opts.q}%` },
      );
    }
    const total = await base.clone().getCount();
    const rows = await base
      .orderBy("t.created_at", "DESC")
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();
    return { items: await this.hydrate(rows), total, stats };
  }

  async findById(id: number): Promise<Task | null> {
    // A malformed path param ("NaN") used to reach Postgres and surface as a
    // 500. It is simply "no such task" — the service turns null into a 404.
    const numeric = Number(id);
    if (!Number.isInteger(numeric) || numeric <= 0) return null;
    const task = await this.repository.findOne({ where: { id: numeric } });
    if (!task) return null;
    return (await this.hydrate([task]))[0];
  }

  async markOverdueTasksUnfinished(today: string): Promise<Task[]> {
    const activeStatuses = [TaskStatus.PENDING, TaskStatus.IN_PROGRESS];
    const candidates = await this.repository
      .createQueryBuilder("task")
      .select("task.id")
      .where("task.status IN (:...activeStatuses)", { activeStatuses })
      .andWhere("task.deadline ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'")
      .andWhere("task.deadline < :today", { today })
      .getMany();
    const unfinished: Task[] = [];
    for (const candidate of candidates) {
      const result = await this.repository
        .createQueryBuilder()
        .update(Task)
        .set({ status: TaskStatus.UNFINISHED })
        .where(
          '"id" = :id AND "status" IN (:...activeStatuses) AND "deadline" ~ :deadlinePattern AND "deadline" < :today',
          {
            id: candidate.id,
            activeStatuses,
            deadlinePattern: "^[0-9]{4}-[0-9]{2}-[0-9]{2}$",
            today,
          },
        )
        .execute();
      if (!result.affected) continue;
      const task = await this.findById(candidate.id);
      if (task) unfinished.push(task);
    }
    return unfinished;
  }

  async submitTaskForReview(
    id: number,
    patch: Partial<Task>,
    today: string,
  ): Promise<Task | null> {
    const result = await this.repository
      .createQueryBuilder()
      .update(Task)
      .set(patch)
      .where('"id" = :id', { id })
      .andWhere('"status" = :status', { status: TaskStatus.IN_PROGRESS })
      .andWhere('("deadline" IS NULL OR "deadline" = \'\' OR "deadline" >= :today)', { today })
      .returning("*")
      .execute();
    const row = result.raw?.[0];
    if (!row) return null;
    return this.findById(id);
  }

  async findByStatus(status: TaskStatus): Promise<Task[]> {
    return this.hydrate(
      await this.repository.find({ where: { status }, order: { createdAt: "DESC" } }),
    );
  }

  async findByPriority(priority: TaskPriority): Promise<Task[]> {
    return this.hydrate(
      await this.repository.find({ where: { priority }, order: { createdAt: "DESC" } }),
    );
  }

  async findByCreator(userId: number): Promise<Task[]> {
    return this.hydrate(
      await this.repository.find({
        where: { createdBy: userId },
        order: { createdAt: "DESC" },
      }),
    );
  }

  async findByAssignee(workerId: number): Promise<Task[]> {
    const links = await this.taskWorkers.find({
      where: { workerId },
    });
    const ids = links.map((l) => Number(l.taskId));
    if (!ids.length) return [];
    return this.hydrate(
      await this.repository.find({ where: { id: In(ids) }, order: { createdAt: "DESC" } }),
    );
  }

  async findByInspectionRequestId(
    inspectionRequestId: number,
  ): Promise<Task | null> {
    const task = await this.repository.findOne({
      where: { inspectionRequestId },
    });
    return task ? (await this.hydrate([task]))[0] : null;
  }

  async create(dto: CreateTaskDto, creatorId?: number): Promise<Task> {
    return this.repository.manager.transaction((manager) =>
      this.createWithin(manager, dto, creatorId),
    );
  }

  /**
   * Create a task inside the caller's transaction (pure DB, no broadcasts or
   * notifications). Used when accepting an inspection request must create the
   * task atomically with the request status change.
   */
  async createWithin(
    manager: EntityManager,
    dto: CreateTaskDto,
    creatorId?: number,
  ): Promise<Task> {
    const data: any = { ...(dto as any) };
    const workers = workerIds(data.assignedWorkers ?? data.workerId ?? data.assignedTo);
    delete data.assignedWorkers;
    delete data.workerId;
    delete data.assignedTo;

    const repo = manager.getRepository(Task);
    const task = repo.create({
      ...data,
      status: workers.length ? TaskStatus.PENDING : data.status || TaskStatus.PENDING,
      acceptanceDeadline: workers.length
        ? new Date(Date.now() + 10 * 60 * 1000)
        : null,
      acceptanceStatus: workers.length ? "awaiting" : "not-required",
      currentWorkers: data.currentWorkers ?? workers.length,
      totalWorkers: data.totalWorkers ?? Math.max(workers.length, 1),
      createdBy: creatorId || 1,
    } as any) as unknown as Task;
    const saved = await repo.save(task);
    if (workers.length) {
      await manager
        .getRepository(TaskWorker)
        .createQueryBuilder()
        .insert()
        .values(workers.map((workerId) => ({ taskId: saved.id, workerId })))
        .orIgnore()
        .execute();
    }
    (saved as any).assignedWorkers = workers;
    return saved;
  }

  /**
   * Complete a task and, in the same transaction, close the linked inspection
   * request when it is still `accepted`. Idempotent by construction: a repeat
   * completion only re-saves the task and the guarded `accepted` -> `completed`
   * update matches nothing, so the request never regresses and no duplicate
   * record is produced.
   */
  async findInspectionRequestStatus(id: number): Promise<string | null> {
    const request = await this.inspectionRequests.findOne({ where: { id } });
    return request?.status ?? null;
  }

  async updateWithInspectionRequestCompletion(
    id: number,
    patch: UpdateTaskDto,
  ): Promise<{ task: Task; completedRequest: InspectionRequest | null }> {
    return this.inspectionRequests.manager.transaction(async (manager) => {
      const repo = manager.getRepository(Task);
      const task = await repo.findOne({ where: { id } });
      if (!task) throw new Error(`Task #${id} not found`);

      // Lock order is request -> task everywhere (respond, inspection submit,
      // delete) so concurrent completion cannot deadlock against them.
      const completing =
        patch.status === TaskStatus.COMPLETED && task.inspectionRequestId;
      const requestRepo = manager.getRepository(InspectionRequest);
      const request = completing
        ? await requestRepo.findOne({
            where: { id: Number(task.inspectionRequestId) },
            lock: { mode: "pessimistic_write" },
          })
        : null;

      Object.assign(task, patch);
      const saved = await repo.save(task);

      let completedRequest: InspectionRequest | null = null;
      if (request && request.status === RequestStatus.ACCEPTED) {
        request.status = RequestStatus.COMPLETED;
        completedRequest = await requestRepo.save(request);
      }

      return { task: (await this.hydrate([saved]))[0], completedRequest };
    });
  }

  async update(id: number, dto: UpdateTaskDto): Promise<Task> {
    const data: any = { ...(dto as any) };
    const hasWorkers = data.assignedWorkers !== undefined;
    const workers = hasWorkers ? workerIds(data.assignedWorkers) : null;
    delete data.assignedWorkers;

    return this.repository.manager.transaction(async (manager) => {
      const repo = manager.getRepository(Task);
      const task = await repo.findOne({ where: { id } });
      if (!task) throw new Error(`Task #${id} not found`);
      const previousWorkers = hasWorkers
        ? (await manager.getRepository(TaskWorker).find({ where: { taskId: id } }))
            .map((link) => Number(link.workerId)).sort((a, b) => a - b)
        : null;
      Object.assign(task, data);
      if (workers) {
        const nextWorkers = [...workers].sort((a, b) => a - b);
        const reassigned = JSON.stringify(previousWorkers) !== JSON.stringify(nextWorkers);
        task.currentWorkers = workers.length;
        if (reassigned) {
          task.status = TaskStatus.PENDING;
          task.startedAt = null;
          task.startLocation = null;
          task.acceptanceDeadline = workers.length
            ? new Date(Date.now() + 10 * 60 * 1000)
            : null;
          task.acceptanceStatus = workers.length ? "awaiting" : "not-required";
        }
        await manager.getRepository(TaskWorker).delete({ taskId: id });
        if (workers.length) {
          await manager
            .getRepository(TaskWorker)
            .createQueryBuilder()
            .insert()
            .values(workers.map((workerId) => ({ taskId: id, workerId })))
            .orIgnore()
            .execute();
        }
      }
      const saved = await repo.save(task);
      return (await this.hydrate([saved]))[0];
    });
  }

  async delete(id: number): Promise<boolean> {
    return this.repository.manager.transaction(async (manager) => {
      await manager.getRepository(TaskWorker).delete({ taskId: id });
      const result = await manager.getRepository(Task).delete({ id });
      return (result.affected || 0) > 0;
    });
  }

  async assignWorker(taskId: number, workerId: number): Promise<Task> {
    return this.repository.manager.transaction(async (manager) => {
      const repo = manager.getRepository(Task);
      const task = await repo.findOne({ where: { id: taskId } });
      if (!task) throw new Error(`Task #${taskId} not found`);
      await manager
        .getRepository(TaskWorker)
        .createQueryBuilder()
        .insert()
        .values({ taskId, workerId })
        .orIgnore()
        .execute();
      const count = await manager.getRepository(TaskWorker).count({ where: { taskId } });
      task.currentWorkers = count;
      const saved = await repo.save(task);
      return (await this.hydrate([saved]))[0];
    });
  }

  async unassignWorker(taskId: number, workerId: number): Promise<Task> {
    return this.repository.manager.transaction(async (manager) => {
      const repo = manager.getRepository(Task);
      const task = await repo.findOne({ where: { id: taskId } });
      if (!task) throw new Error(`Task #${taskId} not found`);
      await manager.getRepository(TaskWorker).delete({ taskId, workerId });
      const count = await manager.getRepository(TaskWorker).count({ where: { taskId } });
      task.currentWorkers = count;
      const saved = await repo.save(task);
      return (await this.hydrate([saved]))[0];
    });
  }

  async findExpiredAssignments(now = new Date()): Promise<Task[]> {
    return this.repository
      .createQueryBuilder("t")
      .where("t.acceptance_status = 'awaiting'")
      .andWhere("t.acceptance_deadline <= :now", { now })
      .andWhere("t.status = :status", { status: TaskStatus.PENDING })
      .getMany();
  }

  async expireAssignment(taskId: number, now = new Date()): Promise<Task | null> {
    return this.repository.manager.transaction(async (manager) => {
      const repo = manager.getRepository(Task);
      const task = await repo.findOne({ where: { id: taskId }, lock: { mode: "pessimistic_write" } });
      if (!task || task.acceptanceStatus !== "awaiting" || !task.acceptanceDeadline ||
          new Date(task.acceptanceDeadline).getTime() > now.getTime() || task.status !== TaskStatus.PENDING) return null;
      const workers = await manager.getRepository(TaskWorker).find({ where: { taskId } });
      await manager.getRepository(TaskWorker).delete({ taskId });
      task.currentWorkers = 0;
      task.acceptanceStatus = "expired";
      task.acceptanceDeadline = null;
      const saved = await repo.save(task);
      (saved as any).assignedWorkers = [];
      (saved as any).previousAssignedWorkers = workers.map((worker) => Number(worker.workerId));
      return saved;
    });
  }

  async respondToAssignment(taskId: number, workerId: number, accepted: boolean): Promise<Task | null> {
    return this.repository.manager.transaction(async (manager) => {
      const repo = manager.getRepository(Task);
      const task = await repo.findOne({ where: { id: taskId }, lock: { mode: "pessimistic_write" } });
      if (!task) return null;
      const assigned = await manager.getRepository(TaskWorker).findOne({ where: { taskId, workerId } });
      if (!assigned) return null;
      if (task.acceptanceStatus !== "awaiting" || !task.acceptanceDeadline || new Date(task.acceptanceDeadline).getTime() <= Date.now()) return null;
      task.acceptanceStatus = accepted ? "accepted" : "declined";
      task.acceptanceDeadline = null;
      if (!accepted) {
        await manager.getRepository(TaskWorker).delete({ taskId, workerId });
        task.currentWorkers = Math.max(0, task.currentWorkers - 1);
      }
      const saved = await repo.save(task);
      (saved as any).assignedWorkers = accepted ? [workerId] : [];
      (saved as any).previousAssignedWorkers = accepted ? [] : [workerId];
      return saved;
    });
  }
}
