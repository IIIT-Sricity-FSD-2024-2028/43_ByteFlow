import { Injectable, NotFoundException, Inject, forwardRef } from "@nestjs/common";
import { InspectionsRepository } from "./inspections.repository";
import { Inspection, InspectionStatus } from "./entities/inspection.entity";
import { CreateInspectionDto, UpdateInspectionDto } from "./dto/inspection.dto";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

@Injectable()
export class InspectionsService {
  constructor(
    private readonly repository: InspectionsRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

  async getAll(): Promise<Inspection[]> {
    return this.repository.findAll();
  }

  async getById(id: number): Promise<Inspection> {
    const inspection = await this.repository.findById(id);
    if (!inspection) throw new NotFoundException(`Inspection #${id} not found`);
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
    this.broadcastGateway.notifyRole('supervisor', 'inspections:change', { action: 'created', data: inspection });
    return inspection;
  }

  async update(id: number, dto: UpdateInspectionDto): Promise<Inspection> {
    const inspection = await this.repository.update(id, dto);
    this.broadcastGateway.notifyRole('supervisor', 'inspections:change', { action: 'updated', data: inspection });
    return inspection;
  }

  async delete(id: number): Promise<boolean> {
    const inspection = await this.repository.findById(id);
    if (!inspection) throw new NotFoundException(`Inspection #${id} not found`);
    const result = await this.repository.delete(id);
    if (result) {
      this.broadcastGateway.notifyRole('supervisor', 'inspections:change', { action: 'deleted', data: { id } });
    }
    return result;
  }
}