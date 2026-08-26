import {
  Injectable,
  NotFoundException,
  ForbiddenException,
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

@Injectable()
export class InspectionRequestService {
  constructor(
    private readonly repository: InspectionRequestRepository,
    private readonly broadcastGateway: BroadcastGateway,
    private readonly usersService: UsersService,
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
    const supervisorId = farmer.assignedSupervisorId || 1;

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

    // Any supervisor can respond to pending requests.
    // We remove the strict assignment check to allow all supervisors to see and take action.
    // We take ownership by setting supervisorId to responderId when updating.

    const request = await this.repository.update(id, {
      ...dto,
      supervisorId: responderId, // take ownership
      respondedBy: responderId,
      respondedAt: new Date().toISOString(),
    });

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
