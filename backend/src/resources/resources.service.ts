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

  async getById(
    id: number,
    userId?: number,
    role?: UserRole,
  ): Promise<Resource> {
    const resource = await this.repository.findById(id, userId, role);
    if (!resource) throw new NotFoundException(`Resource #${id} not found`);
    return resource;
  }

  async getByType(
    type: ResourceType,
    userId?: number,
    role?: UserRole,
  ): Promise<Resource[]> {
    return this.repository.findByType(type, userId, role);
  }

  async getPesticides(
    userId?: number,
    role?: UserRole,
  ): Promise<Resource[]> {
    return this.repository.findPesticides(userId, role);
  }

  async getFertilizers(
    userId?: number,
    role?: UserRole,
  ): Promise<Resource[]> {
    return this.repository.findFertilizers(userId, role);
  }

  async getLowStock(
    userId?: number,
    role?: UserRole,
  ): Promise<Resource[]> {
    return this.repository.findLowStock(userId, role);
  }

  private canManage(
    resource: Resource,
    userId?: number,
    role?: UserRole,
  ): boolean {
    const privileged =
      role === UserRole.SUPERVISOR ||
      role === UserRole.ADMIN ||
      role === UserRole.ADMIN1 ||
      role === UserRole.ADMIN2 ||
      role === UserRole.ADMIN3 ||
      role === UserRole.SUPERUSER ||
      role === UserRole.TECHNICAL_ADMIN ||
      role === UserRole.SUPERVISOR_VERIFICATION_ADMIN ||
      role === UserRole.OPERATIONS_ADMIN;
    return privileged || (userId != null && resource.createdBy === userId);
  }

  async update(
    id: number,
    dto: UpdateResourceDto,
    userId?: number,
    role?: UserRole,
  ): Promise<Resource> {
    const existingResource = await this.repository.findById(id, userId, role);
    if (!existingResource)
      throw new NotFoundException(`Resource #${id} not found`);

    if (!this.canManage(existingResource, userId, role)) {
      throw new ForbiddenException("You can only update your own resources");
    }

    const resource = await this.repository.update(id, dto);
    this.broadcastGateway.broadcastResourceChange("updated", resource);
    return resource;
  }

  async delete(id: number, userId?: number, role?: UserRole): Promise<boolean> {
    const existingResource = await this.repository.findById(id, userId, role);
    if (!existingResource)
      throw new NotFoundException(`Resource #${id} not found`);

    if (!this.canManage(existingResource, userId, role)) {
      throw new ForbiddenException("You can only delete your own resources");
    }

    const result = await this.repository.delete(id);
    if (result) {
      this.broadcastGateway.broadcastResourceChange("deleted", { id });
    }
    return result;
  }
}
