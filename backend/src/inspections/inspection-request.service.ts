import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Inject,
  forwardRef,
} from "@nestjs/common";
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
import { TaskPriority, TaskStatus } from "../tasks/entities/task.entity";

@Injectable()
export class InspectionRequestService {
  constructor(
    private readonly repository: InspectionRequestRepository,
    private readonly broadcastGateway: BroadcastGateway,
    private readonly usersService: UsersService,
    @Inject(forwardRef(() => TasksService))
    private readonly tasksService: TasksService,
  ) {}

  async getAll(): Promise<InspectionRequest[]> {
    return this.repository.findAll();
  }

  async getById(id: number): Promise<InspectionRequest> {
    const request = await this.repository.findById(id);
    if (!request)
      throw new NotFoundException(`Inspection request #${id} not found`);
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

    const request = await this.repository.create(
      dto,
      farmerId,
      farmer.name || `Farmer #${farmerId}`,
      supervisorId,
    );

    this.broadcastGateway.notifyRole(
      "Supervisor",
      "inspectionRequests:change",
      {
        action: "created",
        data: request,
      },
    );

    return request;
  }

  async respond(
    id: number,
    dto: UpdateInspectionRequestDto,
    responderId: number,
  ): Promise<InspectionRequest> {
    const existingRequest = await this.repository.findById(id);
    if (!existingRequest) {
      throw new NotFoundException(`Inspection request #${id} not found`);
    }

    const request = await this.repository.update(id, {
      ...dto,
      supervisorId: responderId, // take ownership
      respondedBy: responderId,
      respondedAt: new Date().toISOString(),
    });

    if (dto.status === RequestStatus.ACCEPTED) {
      const existingTask =
        await this.tasksService.getTaskByInspectionRequestId(id);
      if (!existingTask) {
        const inspectionDate = request.preferredDate
          ? new Date(request.preferredDate).toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })
          : "Not specified";
        const requestDate = new Date(request.createdAt).toLocaleDateString(
          "en-US",
          { month: "long", day: "numeric", year: "numeric" },
        );

        const taskDescription = [
          `Farmer: ${request.farmerName}`,
          `Farm: ${request.farmName || "Not specified"}`,
          `Inspection Date: ${inspectionDate}`,
          `Request Date: ${requestDate}`,
          request.message ? `Message: ${request.message}` : "",
        ]
          .filter(Boolean)
          .join(" | ");

        await this.tasksService.createTask(
          {
            title: "Farm Inspection",
            description: taskDescription,
            detailedDescription: `Go to the farm and conduct the inspection for ${request.farmerName}. ${request.message ? `Farmer message: ${request.message}` : ""}`,
            priority: TaskPriority.MEDIUM,
            deadline: request.preferredDate || undefined,
            status: TaskStatus.PENDING,
            assignedWorkers: [responderId],
            inspectionRequestId: id,
          },
          responderId,
        );
      }
    }

    this.broadcastGateway.notifyUser(
      request.farmerId,
      "inspectionRequests:change",
      {
        action: "updated",
        data: request,
      },
    );

    return request;
  }

  async delete(id: number, userId: number): Promise<boolean> {
    const existingRequest = await this.repository.findById(id);
    if (!existingRequest) {
      throw new NotFoundException(`Inspection request #${id} not found`);
    }

    if (
      existingRequest.farmerId !== userId &&
      existingRequest.supervisorId !== userId
    ) {
      throw new ForbiddenException("You can only delete your own requests");
    }

    const result = await this.repository.delete(id);
    if (result) {
      this.broadcastGateway.notifyRole(
        "Supervisor",
        "inspectionRequests:change",
        {
          action: "deleted",
          data: { id },
        },
      );
    }
    return result;
  }
}
