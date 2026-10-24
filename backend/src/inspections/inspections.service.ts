import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import { InspectionsRepository } from "./inspections.repository";
import { Inspection, InspectionStatus } from "./entities/inspection.entity";
import { CreateInspectionDto, UpdateInspectionDto } from "./dto/inspection.dto";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { UserRole } from "../common/enums/role.enum";

@Injectable()
export class InspectionsService {
  constructor(
    private readonly repository: InspectionsRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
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
    const inspection = await this.repository.create(dto, userId);
    this.broadcastGateway.notifyRole("supervisor", "inspections:change", {
      action: "created",
      data: inspection,
    });
    return inspection;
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
