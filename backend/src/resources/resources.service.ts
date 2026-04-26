import { Injectable, NotFoundException, Inject, forwardRef } from "@nestjs/common";
import { ResourcesRepository } from "./resources.repository";
import { Resource, ResourceType } from "./entities/resource.entity";
import { CreateResourceDto } from "./dto/create-resource.dto";
import { UpdateResourceDto } from "./dto/update-resource.dto";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

@Injectable()
export class ResourcesService {
  constructor(
    private readonly repository: ResourcesRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

  async create(dto: CreateResourceDto, userId?: number): Promise<Resource> {
    const resource = await this.repository.create(dto, userId);
    this.broadcastGateway.broadcastResourceChange('created', resource);
    return resource;
  }

  async getAll(): Promise<Resource[]> {
    return this.repository.findAll();
  }

  async getById(id: number): Promise<Resource> {
    const resource = await this.repository.findById(id);
    if (!resource) throw new NotFoundException(`Resource #${id} not found`);
    return resource;
  }

  async getByType(type: ResourceType): Promise<Resource[]> {
    return this.repository.findByType(type);
  }

  async getPesticides(): Promise<Resource[]> {
    return this.repository.findPesticides();
  }

  async getFertilizers(): Promise<Resource[]> {
    return this.repository.findFertilizers();
  }

  async getLowStock(): Promise<Resource[]> {
    return this.repository.findLowStock();
  }

  async update(id: number, dto: UpdateResourceDto): Promise<Resource> {
    const resource = await this.repository.update(id, dto);
    this.broadcastGateway.broadcastResourceChange('updated', resource);
    return resource;
  }

  async delete(id: number): Promise<boolean> {
    const resource = await this.repository.findById(id);
    if (!resource) throw new NotFoundException(`Resource #${id} not found`);
    const result = await this.repository.delete(id);
    if (result) {
      this.broadcastGateway.broadcastResourceChange('deleted', { id });
    }
    return result;
  }
}