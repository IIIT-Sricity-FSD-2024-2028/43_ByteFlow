import { Injectable } from "@nestjs/common";
import { Crop, CropStatus, CropSeason } from "./entities/crop.entity";
import { CreateCropDto } from "./dto/create-crop.dto";
import { UpdateCropDto } from "./dto/update-crop.dto";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

@Injectable()
export class CropsRepository {

  async findAll(): Promise<Crop[]> {
    return [...inMemoryStore.crops];
  }

  async findById(id: number): Promise<Crop | null> {
    return inMemoryStore.crops.find(c => c.id === id) || null;
  }

  async findByField(field: string): Promise<Crop[]> {
    return inMemoryStore.crops.filter(c => c.field === field);
  }

  async findBySeason(season: CropSeason): Promise<Crop[]> {
    return inMemoryStore.crops.filter(c => c.season === season);
  }

  async findByStatus(status: CropStatus): Promise<Crop[]> {
    return inMemoryStore.crops.filter(c => c.status === status);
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
