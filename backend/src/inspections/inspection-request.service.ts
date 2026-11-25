import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import { EntityManager } from "typeorm";
import { InspectionRequestRepository } from "./inspection-request.repository";
import {
  InspectionRequest,
  RequestStatus,
} from "./entities/inspection-request.entity";
import {
  CreateInspectionRequestDto,
  UpdateInspectionRequestDto,
} from "./dto/inspection-request.dto";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { UsersService } from "../users/users.service";
import { TasksService } from "../tasks/tasks.service";
import {
  Task,
  TaskPriority,
  TaskStatus,
} from "../tasks/entities/task.entity";
import { CreateTaskDto } from "../tasks/dto/create-task.dto";
import { NotificationsService } from "../notifications/notifications.service";
import { UserRole } from "../common/enums/role.enum";
import {
  MonthlyVisitLimitError,
  VisitQuotaService,
} from "./visit-quota.service";

/** PostgreSQL unique-violation SQLSTATE. */
function isUniqueViolation(error: any): boolean {
  return error?.code === "23505" || error?.driverError?.code === "23505";
}

@Injectable()
export class InspectionRequestService {
  private readonly logger = new Logger(InspectionRequestService.name);

  constructor(
    private readonly repository: InspectionRequestRepository,
    private readonly broadcastGateway: BroadcastGateway,
    private readonly usersService: UsersService,
    @Inject(forwardRef(() => TasksService))
    private readonly tasksService: TasksService,
    private readonly notifications: NotificationsService,
    private readonly quota: VisitQuotaService,
  ) {}

  async getAll(): Promise<InspectionRequest[]> {
    return this.repository.findAll();
  }

  /**
   * Object-level read authorization:
   *  - Farmer: only requests they raised.
   *  - Supervisor: only requests routed to them or already answered by them.
   * Unknown ids keep returning 404; a request that exists but is not yours
   * returns 403 (never 404, so the caller is not lied to about existence).
   */
  async getById(
    id: number,
    userId?: number,
    role?: UserRole,
  ): Promise<InspectionRequest> {
    const request = await this.repository.findById(id);
    if (!request)
      throw new NotFoundException(`Inspection request #${id} not found`);

    const uid = Number(userId);
    if (role === UserRole.FARMER && Number(request.farmerId) !== uid) {
      throw new ForbiddenException("You cannot view this inspection request");
    }
    if (
      role === UserRole.SUPERVISOR &&
      Number(request.supervisorId) !== uid &&
      Number(request.respondedBy) !== uid
    ) {
      throw new ForbiddenException("You cannot view this inspection request");
    }
    return request;
  }

  async getByFarmer(farmerId: number): Promise<InspectionRequest[]> {
    return this.repository.findByFarmer(farmerId);
  }

  async getBySupervisor(supervisorId: number): Promise<InspectionRequest[]> {
    return this.repository.findBySupervisor(supervisorId);
  }

  async getPendingBySupervisor(
    supervisorId: number,
  ): Promise<InspectionRequest[]> {
    return this.repository.findPendingBySupervisor(supervisorId);
  }

  async create(
    dto: CreateInspectionRequestDto,
    farmerId: number,
  ): Promise<InspectionRequest> {
    const farmer = await this.usersService.getUserById(farmerId);
    const supervisorId = farmer.assignedSupervisorId;
    if (!supervisorId) {
      // Previously fell back to supervisor id 1 (the Superuser), so requests
      // from supervisor-less farmers were routed to nobody. Block with a
      // clear message instead — the farmer journey requires a supervisor.
      throw new BadRequestException(
        "Choose a supervisor before requesting an inspection. Use Find Supervisor to establish a supervision.",
      );
    }

    const duplicate = await this.repository.findPendingDuplicate(
      farmerId,
      dto.farmName ?? null,
      dto.preferredDate ?? null,
    );
    if (duplicate) {
      throw new ConflictException(
        "You already have a pending inspection request for this farm and date.",
      );
    }

    // The plan's monthly farm visits are the allowance: asking again after the
    // month's visits are booked is refused until the calendar month rolls over.
    try {
      await this.quota.assertCanRequest(farmerId);
    } catch (error) {
      if (error instanceof MonthlyVisitLimitError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    let request: InspectionRequest;
    try {
      request = await this.repository.create(
        dto,
        farmerId,
        farmer.name || `Farmer #${farmerId}`,
        supervisorId,
      );
    } catch (error) {
      // Two POSTs can pass the check above before either insert commits; the
      // partial unique index (UQ_inspection_requests_pending_duplicate) makes
      // PostgreSQL reject the loser. Surface the same 409 as the sequential
      // path instead of a 500.
      const code =
        (error as any)?.driverError?.code ?? (error as any)?.code ?? null;
      if (code === "23505") {
        throw new ConflictException(
          "You already have a pending inspection request for this farm and date.",
        );
      }
      throw error;
    }

    this.broadcastGateway.notifyRole(
      "Supervisor",
      "inspectionRequests:change",
      {
        action: "created",
        data: request,
      },
    );

    await this.notifySafely([supervisorId], {
      type: "inspection_request_created",
      title: "New inspection request",
      body: `${request.farmerName} requested an inspection${
        request.farmName ? ` for ${request.farmName}` : ""
      }${request.preferredDate ? ` on ${request.preferredDate}` : ""}.`,
      link: "/supervisor/dashboard",
      dedupeKey: `inspection_request:${request.id}:created:supervisor`,
    });

    return request;
  }

  /**
   * Supervisor decision. Only the supervisor the request is routed to may
   * respond. Decisions are idempotent (same decision again -> 200, no new
   * task/notification) and contradictory decisions are a 409.
   *
   * Accepting creates exactly one "Farm Inspection" task. The request row is
   * locked (SELECT ... FOR UPDATE) and the task is created in that same
   * transaction, so two concurrent accepts serialize: the loser sees the
   * accepted status and returns the existing record. The partial unique index
   * on tasks.inspection_request_id backs this up at the database level.
   */
  async respond(
    id: number,
    dto: UpdateInspectionRequestDto,
    responderId: number,
  ): Promise<InspectionRequest> {
    const decision = dto.status;
    if (
      decision !== RequestStatus.ACCEPTED &&
      decision !== RequestStatus.REJECTED
    ) {
      throw new BadRequestException(
        "A decision (accepted or rejected) is required.",
      );
    }

    const outcome = await this.repository.withTransaction(async (manager) => {
      const requestRepo = manager.getRepository(InspectionRequest);
      const request = await requestRepo.findOne({
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!request) {
        throw new NotFoundException(`Inspection request #${id} not found`);
      }
      if (Number(request.supervisorId) !== Number(responderId)) {
        throw new ForbiddenException(
          "You can only respond to inspection requests assigned to you",
        );
      }

      if (request.status !== RequestStatus.PENDING) {
        if (request.status === decision) {
          return { request, changed: false };
        }
        throw new ConflictException(
          `This request has already been ${request.status}.`,
        );
      }
      request.status = decision;
      request.respondedBy = responderId;
      request.respondedAt = new Date();
      if (dto.responseNote !== undefined) {
        request.responseNote = dto.responseNote;
      }

      // Accepting books the visit, so the month it was raised in must still
      // have an allowance left. Checked under the row lock so two accepts for
      // the same farmer cannot both take the last slot.
      if (decision === RequestStatus.ACCEPTED) {
        try {
          await this.quota.assertCanAccept(
            request.farmerId,
            request.createdAt,
            manager,
          );
        } catch (error) {
          if (error instanceof MonthlyVisitLimitError) {
            throw new BadRequestException(error.message);
          }
          throw error;
        }
      }
      const saved = await requestRepo.save(request);

      if (decision === RequestStatus.ACCEPTED) {
        await this.createInspectionTask(manager, saved, responderId);
      }

      return { request: saved, changed: true };
    });

    const request = outcome.request;
    this.broadcastGateway.notifyUser(
      request.farmerId,
      "inspectionRequests:change",
      {
        action: "updated",
        data: request,
      },
    );

    if (outcome.changed) {
      const farmLabel = request.farmName ? ` for ${request.farmName}` : "";
      if (request.status === RequestStatus.ACCEPTED) {
        await this.notifySafely([request.farmerId], {
          type: "inspection_request_accepted",
          title: "Inspection request accepted",
          body: `Your inspection request${farmLabel} was accepted. A Farm Inspection task has been created.`,
          link: "/farmer/inspections",
          dedupeKey: `inspection_request:${request.id}:accepted:farmer`,
        });
      } else {
        await this.notifySafely([request.farmerId], {
          type: "inspection_request_declined",
          title: "Inspection request declined",
          body: `Your inspection request${farmLabel} was declined.${
            request.responseNote ? ` Note: ${request.responseNote}` : ""
          }`,
          link: "/farmer/inspections",
          dedupeKey: `inspection_request:${request.id}:declined:farmer`,
        });
      }
    }

    return request;
  }

  async delete(
    id: number,
    userId: number,
    role?: UserRole,
  ): Promise<boolean> {
    const outcome = await this.repository.withTransaction(async (manager) => {
      const requestRepo = manager.getRepository(InspectionRequest);
      const request = await requestRepo.findOne({
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!request) {
        throw new NotFoundException(`Inspection request #${id} not found`);
      }
      this.assertCanManage(request, userId, role);

      if (request.status === RequestStatus.COMPLETED) {
        throw new BadRequestException(
          "Completed inspections are part of the history and cannot be deleted.",
        );
      }

      const taskRepo = manager.getRepository(Task);
      const linkedTask = await taskRepo.findOne({
        where: { inspectionRequestId: id },
      });
      if (linkedTask && linkedTask.status === TaskStatus.COMPLETED) {
        // A completed task means the inspection happened; the request is
        // history even if a legacy row never propagated its status.
        throw new BadRequestException(
          "The linked inspection task is completed; this request is part of the inspection history and cannot be deleted.",
        );
      }
      if (linkedTask && linkedTask.status !== TaskStatus.COMPLETED) {
        // Preserve the task row as history: cancel it and record why before
        // the request row (and the FK link) goes away.
        linkedTask.status = TaskStatus.CANCELLED;
        linkedTask.completionReport = {
          ...((linkedTask as any).completionReport || {}),
          cancelledBy: Number(userId) || null,
          cancelledAt: new Date().toISOString(),
          cancelReason: `Inspection request #${id} was deleted.`,
        } as any;
        await taskRepo.save(linkedTask);
      }

      await requestRepo.delete({ id });
      return { id, linkedTaskId: linkedTask?.id };
    });

    this.broadcastGateway.notifyRole(
      "Supervisor",
      "inspectionRequests:change",
      {
        action: "deleted",
        data: { id },
      },
    );
    return outcome.id === id;
  }

  /** Farmer must own the request; supervisors must own or have responded. */
  private assertCanManage(
    request: InspectionRequest,
    userId: number,
    role?: UserRole,
  ): void {
    const uid = Number(userId);
    if (role === UserRole.FARMER) {
      if (Number(request.farmerId) !== uid) {
        throw new ForbiddenException("You can only delete your own requests");
      }
      return;
    }
    if (role === UserRole.SUPERVISOR) {
      if (
        Number(request.supervisorId) !== uid &&
        Number(request.respondedBy) !== uid
      ) {
        throw new ForbiddenException("You can only delete your own requests");
      }
      return;
    }
    // Service-level callers without a role keep the original either-party rule.
    if (
      Number(request.farmerId) !== uid &&
      Number(request.supervisorId) !== uid &&
      Number(request.respondedBy) !== uid
    ) {
      throw new ForbiddenException("You can only delete your own requests");
    }
  }

  private buildInspectionTask(request: InspectionRequest): CreateTaskDto {
    const inspectionDate = request.preferredDate
      ? new Date(request.preferredDate).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : "Not specified";
    const requestDate = new Date(request.createdAt).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });

    const taskDescription = [
      `Farmer: ${request.farmerName}`,
      `Farm: ${request.farmName || "Not specified"}`,
      `Inspection Date: ${inspectionDate}`,
      `Request Date: ${requestDate}`,
      request.message ? `Message: ${request.message}` : "",
    ]
      .filter(Boolean)
      .join(" | ");

    return {
      title: "Farm Inspection",
      description: taskDescription,
      detailedDescription: `Go to the farm and conduct the inspection for ${request.farmerName}. ${
        request.message ? `Farmer message: ${request.message}` : ""
      }`,
      priority: TaskPriority.MEDIUM,
      deadline: request.preferredDate || undefined,
      status: TaskStatus.PENDING,
      // The supervisor handles this task themselves; assigning them as a
      // "worker" would queue a bogus task_assigned notification and a
      // /worker/schedule link to a supervisor account.
      assignedWorkers: [],
      inspectionRequestId: request.id,
    } as CreateTaskDto;
  }

  /**
   * Create the one task for an accepted request. Runs inside the caller's
   * transaction (via a savepoint) so a unique-index race does not poison it:
   * the 23505 loser rolls back to the savepoint and reuses the winning row.
   */
  private async createInspectionTask(
    manager: EntityManager,
    request: InspectionRequest,
    responderId: number,
  ): Promise<Task> {
    const taskRepo = manager.getRepository(Task);
    const existing = await taskRepo.findOne({
      where: { inspectionRequestId: request.id },
    });
    if (existing) return existing;

    const dto = this.buildInspectionTask(request);

    try {
      return await manager.transaction((inner) =>
        this.tasksService.createTaskWithin(inner, dto, responderId),
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await taskRepo.findOne({
        where: { inspectionRequestId: request.id },
      });
      if (raced) return raced;
      throw error;
    }
  }

  /** A notification must never roll back or 500 a completed decision. */
  private async notifySafely(
    userIds: number[],
    input: {
      type: string;
      title: string;
      body?: string;
      link?: string;
      dedupeKey: string;
    },
  ): Promise<void> {
    try {
      await this.notifications.createForUsers(userIds, input);
    } catch (error) {
      this.logger.warn(
        `Failed to persist '${input.type}' notification: ${
          (error as Error)?.message ?? error
        }`,
      );
    }
  }
}
