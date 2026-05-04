import { Injectable } from "@nestjs/common";
import { Resource, ResourceType } from "./entities/resource.entity";
import { CreateResourceDto } from "./dto/create-resource.dto";
import { UpdateResourceDto } from "./dto/update-resource.dto";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { UserRole } from "../common/enums/role.enum";

@Injectable()
export class ResourcesRepository {
  async findAll(userId?: number, role?: UserRole): Promise<Resource[]> {
    if (
      role === UserRole.SUPERUSER ||
      role === UserRole.SUPERVISOR ||
      role === UserRole.FARMER
    ) {
      return [...inMemoryStore.resources];
    }
    if (userId) {
      return inMemoryStore.resources.filter((r) => r.createdBy === userId);
    }
    return [...inMemoryStore.resources];
  }

  async findById(id: number): Promise<Resource | null> {
    return inMemoryStore.resources.find((r) => r.id === id) || null;
  }

  async findByType(type: ResourceType): Promise<Resource[]> {
    return inMemoryStore.resources.filter((r) => r.type === type);
  }

  async findPesticides(): Promise<Resource[]> {
    return inMemoryStore.resources.filter(
      (r) => r.type === ResourceType.PESTICIDE,
    );
  }

  async findFertilizers(): Promise<Resource[]> {
    return inMemoryStore.resources.filter(
      (r) => r.type === ResourceType.FERTILIZER,
    );
  }

  async findLowStock(): Promise<Resource[]> {
    return inMemoryStore.resources.filter((r) => r.quantity <= r.threshold);
  }

  async create(dto: CreateResourceDto, userId?: number): Promise<Resource> {
    const id = getNextId("resources");
    const resource: any = {
      id,
      ...dto,
      status: dto.quantity <= dto.threshold ? "low" : "good",
      createdBy: userId || 1,
      createdAt: new Date(),
    };
    inMemoryStore.resources.push(resource);
    await saveStore();
    return resource;
  }

  async update(id: number, dto: UpdateResourceDto): Promise<Resource> {
    const index = inMemoryStore.resources.findIndex((r) => r.id === id);
    if (index === -1) throw new Error(`Resource #${id} not found`);

    const updatedResource = {
      ...inMemoryStore.resources[index],
      ...dto,
    };

    // Automatically recalculate status if quantity or threshold is provided
    if (dto.quantity !== undefined || dto.threshold !== undefined) {
      updatedResource.status =
        updatedResource.quantity <= updatedResource.threshold ? "low" : "good";
    }

    inMemoryStore.resources[index] = updatedResource;
    await saveStore();
    return inMemoryStore.resources[index];
  }

  async delete(id: number): Promise<boolean> {
    const index = inMemoryStore.resources.findIndex((r) => r.id === id);
    if (index === -1) return false;
    inMemoryStore.resources.splice(index, 1);
    await saveStore();
    return true;
  }
}
