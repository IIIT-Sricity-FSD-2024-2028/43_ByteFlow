import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import { InspectionsRepository } from "./inspections.repository";
import {
  CreateInspectionDto,
  UpdateInspectionDto,
} from "./dto/inspection.dto";
import { Inspection, InspectionStatus } from "./entities/inspection.entity";
import {
  InspectionRequest,
  RequestStatus,
} from "./entities/inspection-request.entity";
import { Task, TaskStatus } from "../tasks/entities/task.entity";
import { NotificationsService } from "../notifications/notifications.service";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { UserRole } from "../common/enums/role.enum";

@Injectable()
export class InspectionsService {
  private readonly logger = new Logger(InspectionsService.name);

  constructor(
    private readonly repository: InspectionsRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
    private readonly notifications: NotificationsService,
  ) {}

  async getAll(userId?: number, role?: UserRole): Promise<Inspection[]> {
    return this.repository.findAll(userId, role);
  }

  async getById(
    id: number,
    userId?: number,
    role?: UserRole,
  ): Promise<Inspection> {
    const inspection = await this.repository.findById(id);
    if (!inspection) throw new NotFoundException(`Inspection #${id} not found`);

    // Object-level authorization: a farmer may only read an inspection
    // recorded against their own farm (or one they authored).
    if (
      role === UserRole.FARMER &&
      userId &&
      Number(inspection.farmerId) !== Number(userId) &&
      Number(inspection.createdBy) !== Number(userId)
    ) {
      throw new ForbiddenException("You cannot view this inspection");
    }
    return inspection;
  }

  async getByFarm(farmId: string): Promise<Inspection[]> {
    return this.repository.findByFarm(farmId);
  }

  async getByStatus(status: InspectionStatus): Promise<Inspection[]> {
    return this.repository.findByStatus(status);
  }

  async create(dto: CreateInspectionDto, userId?: number): Promise<Inspection> {
    if (dto.inspectionRequestId) {
      return this.createFromInspectionRequest(dto, userId);
    }

    const inspection = await this.repository.create(dto, userId);
    this.broadcastGateway.notifyRole("supervisor", "inspections:change", {
      action: "created",
      data: inspection,
    });
    return inspection;
  }

  /**
   * Supervisor completes an accepted inspection request: the report, the
   * linked task and the request status are written in one transaction, so a
   * request can never be completed without its task (or produce two reports).
   */
  private async createFromInspectionRequest(
    dto: CreateInspectionDto,
    userId?: number,
  ): Promise<Inspection> {
    const requestId = Number(dto.inspectionRequestId);
    const outcome = await this.repository.withTransaction(async (manager) => {
      const requestRepo = manager.getRepository(InspectionRequest);
      const request = await requestRepo.findOne({
        where: { id: requestId },
        lock: { mode: "pessimistic_write" },
      });
      if (!request) {
        throw new NotFoundException(`Inspection request #${requestId} not found`);
      }

      const caller = Number(userId);
      if (
        Number(request.supervisorId) !== caller &&
        Number(request.respondedBy) !== caller
      ) {
        throw new ForbiddenException(
          "You can only complete an inspection request assigned to you",
        );
      }
      if (request.status === RequestStatus.COMPLETED) {
        throw new BadRequestException(
          "This inspection request is already completed.",
        );
      }
      if (request.status !== RequestStatus.ACCEPTED) {
        throw new BadRequestException(
          "This inspection request has not been accepted yet.",
        );
      }

      const inspectionRepo = manager.getRepository(Inspection);
      const existing = await inspectionRepo.findOne({
        where: { inspectionRequestId: request.id },
      });
      if (existing) {
        throw new BadRequestException(
          "This inspection request is already completed.",
        );
      }

      const inspection = await this.repository.createWithin(
        manager,
        {
          ...dto,
          farmName: dto.farmName ?? (request.farmName as string),
          farmId: dto.farmId ?? (request.farmId as string),
          farmerId: request.farmerId,
        } as any,
        userId,
      );

      // Close the linked task the accept step created, then the request.
      const taskRepo = manager.getRepository(Task);
      const linkedTask = await taskRepo.findOne({
        where: { inspectionRequestId: request.id },
      });
      if (linkedTask && linkedTask.status !== TaskStatus.CANCELLED) {
        linkedTask.status = TaskStatus.COMPLETED;
        await taskRepo.save(linkedTask);
      }

      request.status = RequestStatus.COMPLETED;
      await requestRepo.save(request);

      return { inspection, request };
    });

    this.broadcastGateway.notifyRole("supervisor", "inspections:change", {
      action: "created",
      data: outcome.inspection,
    });

    const farmLabel = outcome.request.farmName
      ? ` for ${outcome.request.farmName}`
      : "";
    try {
      await this.notifications.createForUsers([outcome.request.farmerId], {
        type: "inspection_completed",
        title: "Inspection completed",
        body: `Your inspection request${farmLabel} has been completed.`,
        link: "/farmer/inspections",
        dedupeKey: `inspection_request:${outcome.request.id}:completed:farmer`,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to persist 'inspection_completed' notification: ${
          (error as Error)?.message ?? error
        }`,
      );
    }

    // Reciprocal rating requests: farmer rates the supervisor, supervisor
    // rates the farmer. The deep-link carries the *inspection* id (the report
    // both parties rate), not the request id — the request and the inspection
    // are different rows and an inspection id is what the rating API expects.
    // Best effort — a failure must not undo the inspection.
    try {
      await this.notifications.createForUsers([outcome.request.farmerId], {
        type: "rating_request",
        title: "Rate your supervisor",
        body: `Your inspection${farmLabel} is complete. Share your experience with the supervisor.`,
        link: `/farmer/ratings?inspection=${outcome.inspection.id}&type=farmer_to_supervisor`,
        dedupeKey: `rating:req:inspection:${outcome.request.id}:farmer`,
      });
      const supervisorId =
        Number(outcome.request.supervisorId) || Number(outcome.inspection.createdBy);
      if (supervisorId) {
        await this.notifications.createForUsers([supervisorId], {
          type: "rating_request",
          title: "Rate the farmer",
          body: `The inspection${farmLabel} is complete. Share how the farmer cooperated.`,
          link: `/supervisor/ratings?inspection=${outcome.inspection.id}&type=supervisor_to_farmer`,
          dedupeKey: `rating:req:inspection:${outcome.request.id}:supervisor`,
        });
      }
    } catch (error) {
      this.logger.warn(
        `Failed to persist rating request notifications: ${
          (error as Error)?.message ?? error
        }`,
      );
    }

    return outcome.inspection;
  }

  async update(
    id: number,
    dto: UpdateInspectionDto,
    userId?: number,
    role?: UserRole,
  ): Promise<Inspection> {
    const existingInspection = await this.repository.findById(id);
    if (!existingInspection)
      throw new NotFoundException(`Inspection #${id} not found`);

    if (role !== UserRole.ADMIN && existingInspection.createdBy !== userId) {
      throw new ForbiddenException("You can only update your own inspections");
    }

    const inspection = await this.repository.update(id, dto);
    this.broadcastGateway.notifyRole("supervisor", "inspections:change", {
      action: "updated",
      data: inspection,
    });
    return inspection;
  }

  async delete(id: number, userId?: number, role?: UserRole): Promise<boolean> {
    const existingInspection = await this.repository.findById(id);
    if (!existingInspection)
      throw new NotFoundException(`Inspection #${id} not found`);

    if (role !== UserRole.ADMIN && existingInspection.createdBy !== userId) {
      throw new ForbiddenException("You can only delete your own inspections");
    }

    const result = await this.repository.delete(id);
    if (result) {
      this.broadcastGateway.notifyRole("supervisor", "inspections:change", {
        action: "deleted",
        data: { id },
      });
    }
    return result;
  }
}
