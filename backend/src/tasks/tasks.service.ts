import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import { TasksRepository } from "./tasks.repository";
import { Task, TaskStatus, TaskPriority } from "./entities/task.entity";
import {
  assertIsoDate,
  assertNumber,
  assertText,
} from "../common/validation/domain-validation";
import { CreateTaskDto } from "./dto/create-task.dto";
import { UpdateTaskDto } from "./dto/update-task.dto";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { normalizeDate } from "../common/utils/date.utils";
import { UserRole } from "../common/enums/role.enum";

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
export class TasksService {
  constructor(
    private readonly tasksRepository: TasksRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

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

  async createTask(dto: CreateTaskDto, creatorId?: number): Promise<Task> {
    const normalizedDto = normalizeTaskInput(dto);
    this.validateTaskPayload({ ...normalizedDto, ...dto } as any);
    const task = await this.tasksRepository.create(normalizedDto, creatorId);
    this.broadcastGateway.broadcastTaskChange("created", task);
    return task;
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

    if (role === UserRole.FARMER && userId) {
      const canView =
        task.createdBy === userId || task.assignedWorkers?.includes(userId);
      if (!canView) {
        throw new ForbiddenException("You can only view your own tasks");
      }
    }

    return task;
  }

  async getTasksByStatus(status: TaskStatus): Promise<Task[]> {
    return this.tasksRepository.findByStatus(status);
  }

  async getTasksByPriority(priority: TaskPriority): Promise<Task[]> {
    return this.tasksRepository.findByPriority(priority);
  }

  async getWorkerTasks(workerId: number): Promise<Task[]> {
    return this.tasksRepository.findByAssignee(workerId);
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
    const task = await this.tasksRepository.update(id, normalizedDto);
    this.broadcastGateway.broadcastTaskChange("updated", task);
    return task;
  }

  async updateTaskStatus(
    id: number,
    status: TaskStatus,
    userId?: number,
    role?: UserRole,
    progress?: number,
  ): Promise<Task> {
    const existingTask = await this.tasksRepository.findById(id);
    if (!existingTask) throw new NotFoundException(`Task #${id} not found`);

    if (
      role !== UserRole.ADMIN &&
      role !== UserRole.SUPERVISOR &&
      existingTask.createdBy !== userId &&
      !existingTask.assignedWorkers?.includes(userId)
    ) {
      throw new ForbiddenException("You can only update tasks assigned to you");
    }

    // Workers can't close a task themselves: "done" goes to the farmer for review.
    if (role === UserRole.WORKER) {
      if (status === TaskStatus.COMPLETED || status === TaskStatus.PENDING_REVIEW) {
        throw new BadRequestException(
          "Submit the task for review — your farmer marks it completed.",
        );
      }
      if (existingTask.status === TaskStatus.PENDING_REVIEW) {
        throw new BadRequestException(
          "This task is waiting for your farmer's review.",
        );
      }
      if (existingTask.status === TaskStatus.COMPLETED) {
        throw new BadRequestException("This task is already completed.");
      }
    }

    const patch: any = { status };
    if (progress !== undefined && progress !== null && !Number.isNaN(Number(progress))) {
      patch.progress = Math.max(0, Math.min(100, Number(progress)));
    }

    const task = await this.tasksRepository.update(id, patch);
    this.broadcastGateway.broadcastTaskChange("updated", task);
    return task;
  }

  /** Worker reports an assigned task as done, with an optional note/photo. */
  async submitForReview(
    id: number,
    userId: number,
    body: { note?: string; photoUrl?: string },
  ): Promise<Task> {
    const task = await this.tasksRepository.findById(id);
    if (!task) throw new NotFoundException(`Task #${id} not found`);
    if (!task.assignedWorkers?.map(Number).includes(Number(userId))) {
      throw new ForbiddenException("You can only submit tasks assigned to you");
    }
    if (task.status === TaskStatus.PENDING_REVIEW) {
      throw new BadRequestException("This task is already waiting for review.");
    }
    if (task.status === TaskStatus.COMPLETED || task.status === TaskStatus.CANCELLED) {
      throw new BadRequestException(`This task is already ${task.status}.`);
    }

    const note = String(body?.note ?? "").trim();
    if (note.length > 1000) {
      throw new BadRequestException("Note must be at most 1000 characters");
    }
    const photoUrl = String(body?.photoUrl ?? "").trim();
    // Only files from our own /upload endpoint, never arbitrary links.
    if (photoUrl && !/^\/uploads\/[\w.-]+$/.test(photoUrl)) {
      throw new BadRequestException("Invalid photo");
    }

    const updated = await this.tasksRepository.update(id, {
      status: TaskStatus.PENDING_REVIEW,
      progress: 100,
      completionReport: {
        submittedBy: Number(userId),
        submittedAt: new Date().toISOString(),
        note: note || undefined,
        photoUrl: photoUrl || undefined,
      },
    } as any);
    this.broadcastGateway.broadcastTaskChange("updated", updated);
    return updated;
  }

  /** Farmer (task owner) approves the work or sends it back to the worker. */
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
      throw new ForbiddenException("Only the farmer who created this task can review it");
    }
    if (task.status !== TaskStatus.PENDING_REVIEW) {
      throw new BadRequestException("This task is not waiting for review.");
    }
    const decision = body?.decision;
    if (decision !== "approve" && decision !== "send-back") {
      throw new BadRequestException('Decision must be "approve" or "send-back"');
    }
    const reason = String(body?.reason ?? "").trim();
    if (decision === "send-back" && !reason) {
      throw new BadRequestException("Tell the worker what still needs doing.");
    }
    if (reason.length > 1000) {
      throw new BadRequestException("Reason must be at most 1000 characters");
    }

    const approved = decision === "approve";
    const updated = await this.tasksRepository.update(id, {
      status: approved ? TaskStatus.COMPLETED : TaskStatus.IN_PROGRESS,
      ...(approved ? {} : { progress: 50 }),
      completionReport: {
        ...(task.completionReport || {}),
        reviewedBy: Number(userId),
        reviewedAt: new Date().toISOString(),
        decision: approved ? "approved" : "sent-back",
        reviewReason: reason || undefined,
      },
    } as any);
    this.broadcastGateway.broadcastTaskChange("updated", updated);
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

    const result = await this.tasksRepository.delete(id);
    if (result) {
      this.broadcastGateway.broadcastTaskChange("deleted", { id });
    }
    return result;
  }
}
