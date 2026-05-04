import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import { ResourcesRepository } from "./resources.repository";
import { Resource, ResourceType } from "./entities/resource.entity";
import { CreateResourceDto } from "./dto/create-resource.dto";
import { UpdateResourceDto } from "./dto/update-resource.dto";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { UserRole } from "../common/enums/role.enum";

@Injectable()
export class ResourcesService {
  constructor(
    private readonly repository: ResourcesRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

  async create(dto: CreateResourceDto, userId?: number): Promise<Resource> {
    const resource = await this.repository.create(dto, userId);
    this.broadcastGateway.broadcastResourceChange("created", resource);
    return resource;
  }

  async getAll(userId?: number, role?: UserRole): Promise<Resource[]> {
    return this.repository.findAll(userId, role);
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

  async update(
    id: number,
    dto: UpdateResourceDto,
    userId?: number,
    role?: UserRole,
  ): Promise<Resource> {
    const existingResource = await this.repository.findById(id);
    if (!existingResource)
      throw new NotFoundException(`Resource #${id} not found`);

    if (
      role !== UserRole.SUPERUSER &&
      role !== UserRole.SUPERVISOR &&
      role !== UserRole.FARMER &&
      existingResource.createdBy !== userId
    ) {
      throw new ForbiddenException("You can only update your own resources");
    }

    const resource = await this.repository.update(id, dto);
    this.broadcastGateway.broadcastResourceChange("updated", resource);
    return resource;
  }

  async delete(id: number, userId?: number, role?: UserRole): Promise<boolean> {
    const existingResource = await this.repository.findById(id);
    if (!existingResource)
      throw new NotFoundException(`Resource #${id} not found`);

    if (
      role !== UserRole.SUPERUSER &&
      role !== UserRole.SUPERVISOR &&
      role !== UserRole.FARMER &&
      existingResource.createdBy !== userId
    ) {
      throw new ForbiddenException("You can only delete your own resources");
    }

    const result = await this.repository.delete(id);
    if (result) {
      this.broadcastGateway.broadcastResourceChange("deleted", { id });
    }
    return result;
  }
}
