import { Injectable } from "@nestjs/common";
import { Crop, CropStatus, CropSeason } from "./entities/crop.entity";
import { CreateCropDto } from "./dto/create-crop.dto";
import { UpdateCropDto } from "./dto/update-crop.dto";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { UserRole } from "../common/enums/role.enum";

@Injectable()
export class CropsRepository {
  private isAdminRole(role?: UserRole): boolean {
    return (
      role === UserRole.ADMIN ||
      role === UserRole.ADMIN1 ||
      role === UserRole.ADMIN2 ||
      role === UserRole.ADMIN3 ||
      role === UserRole.MASTER ||
      role === UserRole.SUPERUSER ||
      role === UserRole.TECHNICAL_ADMIN ||
      role === UserRole.SUPERVISOR_VERIFICATION_ADMIN ||
      role === UserRole.OPERATIONS_ADMIN
    );
  }

  private filterByOwnership(
    crops: Crop[],
    userId?: number,
    role?: UserRole,
  ): Crop[] {
    if (!userId) return [];
    let filtered: Crop[] = [];

    if (this.isAdminRole(role)) {
      filtered = crops;
    } else if (role === UserRole.FARMER) {
      filtered = crops.filter((c) => c.createdBy === userId);
    } else if (role === UserRole.SUPERVISOR) {
      const assignedFarmers = inMemoryStore.users
        .filter((u: any) => u.assignedSupervisorId === userId)
        .map((u: any) => u.id);
      filtered = (crops as any[]).filter(
        (c) =>
          c.createdBy === userId ||
          c.assignedSupervisorId === userId ||
          assignedFarmers.includes(c.createdBy),
      );
    } else {
      filtered = (crops as any[]).filter((c) => c.createdBy === userId);
    }

    // Enrich with farmer names
    return filtered.map((crop: any) => {
      const farmer = inMemoryStore.users.find(
        (u: any) => u.id === crop.createdBy,
      );
      return {
        ...crop,
        farmerName:
          farmer?.name ||
          `${farmer?.firstName || ""} ${farmer?.lastName || ""}`.trim() ||
          `Farmer #${crop.createdBy}`,
        farmerEmail: farmer?.email || null,
      };
    });
  }

  async findAll(userId?: number, role?: UserRole): Promise<Crop[]> {
    let crops: Crop[] = [];

    if (this.isAdminRole(role)) {
      crops = [...inMemoryStore.crops];
    } else if (role === UserRole.SUPERVISOR && userId) {
      const assignedFarmers = inMemoryStore.users
        .filter((u: any) => u.assignedSupervisorId === userId)
        .map((u: any) => u.id);
      crops = (inMemoryStore.crops as any[]).filter(
        (c: any) =>
          c.createdBy === userId || assignedFarmers.includes(c.createdBy),
      );
    } else if (role === UserRole.FARMER && userId) {
      crops = inMemoryStore.crops.filter((c) => c.createdBy === userId);
    } else if (userId) {
      crops = (inMemoryStore.crops as any[]).filter(
        (c: any) => c.createdBy === userId,
      );
    }

    // Enrich crops with farmer names
    return crops.map((crop: any) => {
      const farmer = inMemoryStore.users.find(
        (u: any) => u.id === crop.createdBy,
      );
      return {
        ...crop,
        farmerName:
          farmer?.name ||
          `${farmer?.firstName || ""} ${farmer?.lastName || ""}`.trim() ||
          `Farmer #${crop.createdBy}`,
        farmerEmail: farmer?.email || null,
      };
    });
  }

  async findById(
    id: number,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop | null> {
    const crop =
      (inMemoryStore.crops as any[]).find((c) => c.id === id) || null;
    if (!crop) return null;
    if (!userId) return null;
    if (this.isAdminRole(role)) {
      const farmer = inMemoryStore.users.find(
        (u: any) => u.id === crop.createdBy,
      );
      return {
        ...crop,
        farmerName:
          farmer?.name ||
          `${farmer?.firstName || ""} ${farmer?.lastName || ""}`.trim() ||
          `Farmer #${crop.createdBy}`,
        farmerEmail: farmer?.email || null,
      };
    }
    if (role === UserRole.FARMER && crop.createdBy === userId) {
      const farmer = inMemoryStore.users.find(
        (u: any) => u.id === crop.createdBy,
      );
      return {
        ...crop,
        farmerName:
          farmer?.name ||
          `${farmer?.firstName || ""} ${farmer?.lastName || ""}`.trim() ||
          `Farmer #${crop.createdBy}`,
        farmerEmail: farmer?.email || null,
      };
    }
    if (role === UserRole.SUPERVISOR) {
      if (crop.createdBy === userId || crop.assignedSupervisorId === userId) {
        const farmer = inMemoryStore.users.find(
          (u: any) => u.id === crop.createdBy,
        );
        return {
          ...crop,
          farmerName:
            farmer?.name ||
            `${farmer?.firstName || ""} ${farmer?.lastName || ""}`.trim() ||
            `Farmer #${crop.createdBy}`,
          farmerEmail: farmer?.email || null,
        };
      }
      const assignedFarmers = inMemoryStore.users
        .filter((u: any) => u.assignedSupervisorId === userId)
        .map((u: any) => u.id);
      if (assignedFarmers.includes(crop.createdBy)) {
        const farmer = inMemoryStore.users.find(
          (u: any) => u.id === crop.createdBy,
        );
        return {
          ...crop,
          farmerName:
            farmer?.name ||
            `${farmer?.firstName || ""} ${farmer?.lastName || ""}`.trim() ||
            `Farmer #${crop.createdBy}`,
          farmerEmail: farmer?.email || null,
        };
      }
      return null;
    }
    if (crop.createdBy === userId) {
      const farmer = inMemoryStore.users.find(
        (u: any) => u.id === crop.createdBy,
      );
      return {
        ...crop,
        farmerName:
          farmer?.name ||
          `${farmer?.firstName || ""} ${farmer?.lastName || ""}`.trim() ||
          `Farmer #${crop.createdBy}`,
        farmerEmail: farmer?.email || null,
      };
    }
    return null;
  }

  async findByField(
    field: string,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop[]> {
    const crops = (inMemoryStore.crops as any[]).filter(
      (c) => c.field === field,
    );
    return this.filterByOwnership(crops, userId, role);
  }

  async findBySeason(
    season: CropSeason,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop[]> {
    const crops = (inMemoryStore.crops as any[]).filter(
      (c) => c.season === season,
    );
    return this.filterByOwnership(crops, userId, role);
  }

  async findByStatus(
    status: CropStatus,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop[]> {
    const crops = (inMemoryStore.crops as any[]).filter(
      (c) => c.status === status,
    );
    return this.filterByOwnership(crops, userId, role);
  }

  async create(dto: CreateCropDto, userId?: string): Promise<Crop> {
    const id = getNextId("crops");
    if (!userId) {
      throw new Error("User ID is required to create a crop");
    }
    const numericUserId = parseInt(userId, 10);

    const user = inMemoryStore.users.find((u: any) => u.id === numericUserId);
    const assignedSupervisorId = user?.assignedSupervisorId || null;

    const crop: any = {
      id,
      ...dto,
      status: dto.status || CropStatus.PLANNED,
      health: dto.health || 100,
      createdBy: numericUserId,
      assignedSupervisorId,
      // When a farmer creates a crop plan, automatically request an activity
      // timeline from their assigned supervisor so it shows up as a pending
      // request on the supervisor's crop-timelines page.
      timelineStatus:
        assignedSupervisorId != null
          ? "requested"
          : (dto as any).timelineStatus,
      createdAt: new Date(),
    };
    inMemoryStore.crops.push(crop);
    await saveStore();
    return crop;
  }

  async update(id: number, dto: UpdateCropDto): Promise<Crop> {
    const index = inMemoryStore.crops.findIndex((c) => c.id === id);
    if (index === -1) throw new Error(`Crop #${id} not found`);

    inMemoryStore.crops[index] = { ...inMemoryStore.crops[index], ...dto };
    await saveStore();
    return inMemoryStore.crops[index];
  }

  async delete(id: number): Promise<boolean> {
    const index = inMemoryStore.crops.findIndex((c) => c.id === id);
    if (index === -1) return false;
    inMemoryStore.crops.splice(index, 1);
    await saveStore();
    return true;
  }
}
