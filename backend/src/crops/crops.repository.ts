import { Injectable } from "@nestjs/common";
import { Crop, CropStatus, CropSeason } from "./entities/crop.entity";
import { CreateCropDto } from "./dto/create-crop.dto";
import { UpdateCropDto } from "./dto/update-crop.dto";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { UserRole } from "../common/enums/role.enum";

@Injectable()
export class CropsRepository {

  private filterByOwnership(crops: Crop[], userId?: number, role?: UserRole): Crop[] {
    if (!userId) return [];
    if (role === UserRole.SUPERUSER) return crops;
    if (role === UserRole.SUPERVISOR) {
      return (crops as any[]).filter(c => c.createdBy === userId || c.assignedSupervisorId === userId);
    }
    return (crops as any[]).filter(c => c.createdBy === userId);
  }

  async findAll(userId?: number, role?: UserRole): Promise<Crop[]> {
    if (role === UserRole.SUPERUSER) {
      return [...inMemoryStore.crops];
    }
    if (role === UserRole.SUPERVISOR && userId) {
      const assignedFarmers = inMemoryStore.users
        .filter((u: any) => u.assignedSupervisorId === userId)
        .map((u: any) => u.id);
      return (inMemoryStore.crops as any[]).filter((c: any) => c.createdBy === userId || assignedFarmers.includes(c.createdBy));
    }
    if (userId) {
      return (inMemoryStore.crops as any[]).filter((c: any) => c.createdBy === userId);
    }
    return [];
  }

  async findById(id: number, userId?: number, role?: UserRole): Promise<Crop | null> {
    const crop = (inMemoryStore.crops as any[]).find(c => c.id === id) || null;
    if (!crop) return null;
    if (!userId) return null;
    if (role === UserRole.SUPERUSER) return crop;
    if (role === UserRole.SUPERVISOR) {
      if (crop.createdBy === userId || crop.assignedSupervisorId === userId) return crop;
      const assignedFarmers = inMemoryStore.users.filter((u: any) => u.assignedSupervisorId === userId).map((u: any) => u.id);
      if (assignedFarmers.includes(crop.createdBy)) return crop;
      return null;
    }
    if (crop.createdBy === userId) return crop;
    return null;
  }

  async findByField(field: string, userId?: number, role?: UserRole): Promise<Crop[]> {
    const crops = (inMemoryStore.crops as any[]).filter(c => c.field === field);
    return this.filterByOwnership(crops, userId, role);
  }

  async findBySeason(season: CropSeason, userId?: number, role?: UserRole): Promise<Crop[]> {
    const crops = (inMemoryStore.crops as any[]).filter(c => c.season === season);
    return this.filterByOwnership(crops, userId, role);
  }

  async findByStatus(status: CropStatus, userId?: number, role?: UserRole): Promise<Crop[]> {
    const crops = (inMemoryStore.crops as any[]).filter(c => c.status === status);
    return this.filterByOwnership(crops, userId, role);
  }

  async create(dto: CreateCropDto, userId?: string): Promise<Crop> {
    const id = getNextId('crops');
    const crop: any = {
      id,
      ...dto,
      status: dto.status || CropStatus.PLANNED,
      health: dto.health || 100,
      createdBy: userId ? parseInt(userId, 10) : 1,
      createdAt: new Date(),
    };
    inMemoryStore.crops.push(crop);
    await saveStore();
    return crop;
  }

  async update(id: number, dto: UpdateCropDto): Promise<Crop> {
    const index = inMemoryStore.crops.findIndex(c => c.id === id);
    if (index === -1) throw new Error(`Crop #${id} not found`);

    inMemoryStore.crops[index] = { ...inMemoryStore.crops[index], ...dto };
    await saveStore();
    return inMemoryStore.crops[index];
  }

  async delete(id: number): Promise<boolean> {
    const index = inMemoryStore.crops.findIndex(c => c.id === id);
    if (index === -1) return false;
    inMemoryStore.crops.splice(index, 1);
    await saveStore();
    return true;
  }
}
