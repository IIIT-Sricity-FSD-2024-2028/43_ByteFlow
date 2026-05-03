import { Injectable } from "@nestjs/common";
import { Inspection, InspectionStatus } from "./entities/inspection.entity";
import { CreateInspectionDto, UpdateInspectionDto } from "./dto/inspection.dto";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { UserRole } from "../common/enums/role.enum";

@Injectable()
export class InspectionsRepository {
  async findAll(userId?: number, role?: UserRole): Promise<Inspection[]> {
    if (role === UserRole.SUPERUSER || role === UserRole.SUPERVISOR) {
      return [...inMemoryStore.inspections];
    }
    if (userId) {
      return inMemoryStore.inspections.filter((i) => i.createdBy === userId);
    }
    return [...inMemoryStore.inspections];
  }

  async findById(id: number): Promise<Inspection | null> {
    return inMemoryStore.inspections.find((i) => i.id === id) || null;
  }

  async findByFarm(farmId: string): Promise<Inspection[]> {
    return inMemoryStore.inspections.filter((i) => i.farmId === farmId);
  }

  async findByStatus(status: InspectionStatus): Promise<Inspection[]> {
    return inMemoryStore.inspections.filter((i) => i.status === status);
  }

  async findByCreator(userId: number): Promise<Inspection[]> {
    return inMemoryStore.inspections.filter((i) => i.createdBy === userId);
  }

  async create(dto: CreateInspectionDto, userId?: number): Promise<Inspection> {
    const id = getNextId("inspections");
    const inspection: any = {
      id,
      ...dto,
      status: dto.status || InspectionStatus.DRAFT,
      createdBy: userId || null,
      createdAt: new Date(),
    };
    inMemoryStore.inspections.push(inspection);
    await saveStore();
    return inspection;
  }

  async update(id: number, dto: UpdateInspectionDto): Promise<Inspection> {
    const index = inMemoryStore.inspections.findIndex((i) => i.id === id);
    if (index === -1) throw new Error(`Inspection #${id} not found`);

    inMemoryStore.inspections[index] = {
      ...inMemoryStore.inspections[index],
      ...dto,
    };
    await saveStore();
    return inMemoryStore.inspections[index];
  }

  async delete(id: number): Promise<boolean> {
    const index = inMemoryStore.inspections.findIndex((i) => i.id === id);
    if (index === -1) return false;
    inMemoryStore.inspections.splice(index, 1);
    await saveStore();
    return true;
  }
}
