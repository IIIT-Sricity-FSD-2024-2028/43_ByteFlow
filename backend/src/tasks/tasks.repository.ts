import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { Task, TaskWorker, TaskStatus, TaskPriority } from "./entities/task.entity";
import { CreateTaskDto } from "./dto/create-task.dto";
import { UpdateTaskDto } from "./dto/update-task.dto";
import { UserRole } from "../common/enums/role.enum";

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

  async findAll(userId?: number, role?: UserRole): Promise<Task[]> {
    if (role === UserRole.ADMIN || role === UserRole.SUPERVISOR) {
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

  async findById(id: number): Promise<Task | null> {
    const task = await this.repository.findOne({ where: { id } });
    if (!task) return null;
    return (await this.hydrate([task]))[0];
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
    const data: any = { ...(dto as any) };
    const workers = workerIds(data.assignedWorkers ?? data.workerId ?? data.assignedTo);
    delete data.assignedWorkers;
    delete data.workerId;
    delete data.assignedTo;

    return this.repository.manager.transaction(async (manager) => {
      const repo = manager.getRepository(Task);
      const task = repo.create({
        ...data,
        status: data.status || TaskStatus.PENDING,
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
      Object.assign(task, data);
      if (workers) {
        task.currentWorkers = workers.length;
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
}
