import { Injectable } from "@nestjs/common";
import { Task, TaskStatus, TaskPriority } from "./entities/task.entity";
import { CreateTaskDto } from "./dto/create-task.dto";
import { UpdateTaskDto } from "./dto/update-task.dto";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { UserRole } from "../common/enums/role.enum";

@Injectable()
export class TasksRepository {
  async findAll(userId?: number, role?: UserRole): Promise<Task[]> {
    if (role === UserRole.ADMIN || role === UserRole.SUPERVISOR) {
      return [...inMemoryStore.tasks];
    }
    if (userId) {
      return inMemoryStore.tasks.filter(
        (t) => t.createdBy === userId || t.assignedWorkers?.includes(userId),
      );
    }
    return [];
  }

  async findById(id: number): Promise<Task | null> {
    return inMemoryStore.tasks.find((t) => t.id === id) || null;
  }

  async findByStatus(status: TaskStatus): Promise<Task[]> {
    return inMemoryStore.tasks.filter((t) => t.status === status);
  }

  async findByPriority(priority: TaskPriority): Promise<Task[]> {
    return inMemoryStore.tasks.filter((t) => t.priority === priority);
  }

  async findByCreator(userId: number): Promise<Task[]> {
    return inMemoryStore.tasks.filter((t) => t.createdBy === userId);
  }

  async findByAssignee(workerId: number): Promise<Task[]> {
    return inMemoryStore.tasks.filter((t) =>
      t.assignedWorkers?.includes(workerId),
    );
  }

  async findByInspectionRequestId(
    inspectionRequestId: number,
  ): Promise<Task | null> {
    return (
      inMemoryStore.tasks.find(
        (t) => t.inspectionRequestId === inspectionRequestId,
      ) || null
    );
  }

  async create(dto: CreateTaskDto, creatorId?: number): Promise<Task> {
    const id = getNextId("tasks");
    const task: any = {
      id,
      ...dto,
      status: dto.status || TaskStatus.PENDING,
      currentWorkers: dto.currentWorkers || dto.assignedWorkers?.length || 0,
      assignedWorkers: dto.assignedWorkers || [],
      equipment: dto.equipment || [],
      createdBy: creatorId || 1,
      createdAt: new Date(),
    };
    inMemoryStore.tasks.push(task);
    await saveStore();
    return task;
  }

  async update(id: number, dto: UpdateTaskDto): Promise<Task> {
    const index = inMemoryStore.tasks.findIndex((t) => t.id === id);
    if (index === -1) throw new Error(`Task #${id} not found`);

    inMemoryStore.tasks[index] = {
      ...inMemoryStore.tasks[index],
      ...dto,
      updatedAt: new Date(),
    };
    await saveStore();
    return inMemoryStore.tasks[index];
  }

  async delete(id: number): Promise<boolean> {
    const index = inMemoryStore.tasks.findIndex((t) => t.id === id);
    if (index === -1) return false;
    inMemoryStore.tasks.splice(index, 1);
    await saveStore();
    return true;
  }

  async assignWorker(taskId: number, workerId: number): Promise<Task> {
    const index = inMemoryStore.tasks.findIndex((t) => t.id === taskId);
    if (index === -1) throw new Error(`Task #${taskId} not found`);

    const task = inMemoryStore.tasks[index];
    if (!task.assignedWorkers.includes(workerId)) {
      task.assignedWorkers.push(workerId);
      task.currentWorkers = task.assignedWorkers.length;
    }
    await saveStore();
    return task;
  }

  async unassignWorker(taskId: number, workerId: number): Promise<Task> {
    const index = inMemoryStore.tasks.findIndex((t) => t.id === taskId);
    if (index === -1) throw new Error(`Task #${taskId} not found`);

    const task = inMemoryStore.tasks[index];
    task.assignedWorkers = task.assignedWorkers.filter((w) => w !== workerId);
    task.currentWorkers = task.assignedWorkers.length;
    await saveStore();
    return task;
  }
}
