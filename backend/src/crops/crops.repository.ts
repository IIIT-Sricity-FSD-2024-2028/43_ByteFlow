import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { Crop, CropStatus, CropSeason } from "./entities/crop.entity";
import { CreateCropDto } from "./dto/create-crop.dto";
import { UpdateCropDto } from "./dto/update-crop.dto";
import { UserRole } from "../common/enums/role.enum";
import { User } from "../users/entities/user.entity";

@Injectable()
export class CropsRepository {
  constructor(
    @InjectRepository(Crop)
    private readonly repository: Repository<Crop>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  private isAdminRole(role?: UserRole): boolean {
    return (
      role === UserRole.ADMIN ||
      role === UserRole.ADMIN1 ||
      role === UserRole.ADMIN2 ||
      role === UserRole.ADMIN3 ||
      role === UserRole.SUPERUSER ||
      role === UserRole.TECHNICAL_ADMIN ||
      role === UserRole.SUPERVISOR_VERIFICATION_ADMIN ||
      role === UserRole.OPERATIONS_ADMIN
    );
  }

  private async enrich(crops: Crop[]): Promise<Crop[]> {
    if (!crops.length) return [];
    const ids = [...new Set(crops.map((c) => Number(c.createdBy)).filter(Boolean))];
    const farmers = ids.length
      ? await this.users.find({ where: { id: In(ids) } })
      : [];
    const byId = new Map(farmers.map((f) => [Number(f.id), f]));
    return crops.map((crop: any) => {
      const farmer: any = byId.get(Number(crop.createdBy));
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

  private async assignedFarmerIds(supervisorId: number): Promise<number[]> {
    const rows = await this.users.find({
      where: { assignedSupervisorId: supervisorId },
      select: ["id"],
    });
    return rows.map((r) => Number(r.id));
  }

  private async filterByOwnership(
    crops: Crop[],
    userId?: number,
    role?: UserRole,
  ): Promise<Crop[]> {
    if (!userId) return [];
    let filtered: Crop[] = [];
    if (this.isAdminRole(role)) {
      filtered = crops;
    } else if (role === UserRole.FARMER) {
      filtered = crops.filter((c) => Number(c.createdBy) === Number(userId));
    } else if (role === UserRole.SUPERVISOR) {
      const assigned = await this.assignedFarmerIds(userId);
      filtered = crops.filter(
        (c: any) =>
          Number(c.createdBy) === Number(userId) ||
          Number(c.assignedSupervisorId) === Number(userId) ||
          assigned.includes(Number(c.createdBy)),
      );
    } else {
      filtered = crops.filter((c) => Number(c.createdBy) === Number(userId));
    }
    return this.enrich(filtered);
  }

  async findAll(userId?: number, role?: UserRole): Promise<Crop[]> {
    if (this.isAdminRole(role)) {
      return this.enrich(await this.repository.find({ order: { createdAt: "DESC" } }));
    }
    if (!userId) return [];
    if (role === UserRole.SUPERVISOR) {
      const assigned = await this.assignedFarmerIds(userId);
      const qb = this.repository.createQueryBuilder("c").where(
        "c.created_by = :userId OR c.assigned_supervisor_id = :userId",
        { userId },
      );
      if (assigned.length) {
        qb.orWhere("c.created_by IN (:...assigned)", { assigned });
      }
      return this.enrich(await qb.orderBy("c.created_at", "DESC").getMany());
    }
    return this.enrich(
      await this.repository.find({
        where: { createdBy: userId },
        order: { createdAt: "DESC" },
      }),
    );
  }

  async findById(
    id: number,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop | null> {
    const crop = await this.repository.findOne({ where: { id } });
    if (!crop) return null;
    if (!userId) return null;
    if (this.isAdminRole(role)) return (await this.enrich([crop]))[0];
    if (role === UserRole.FARMER) {
      return Number(crop.createdBy) === Number(userId)
        ? (await this.enrich([crop]))[0]
        : null;
    }
    if (role === UserRole.SUPERVISOR) {
      if (
        Number(crop.createdBy) === Number(userId) ||
        Number(crop.assignedSupervisorId) === Number(userId)
      ) {
        return (await this.enrich([crop]))[0];
      }
      const assigned = await this.assignedFarmerIds(userId);
      return assigned.includes(Number(crop.createdBy))
        ? (await this.enrich([crop]))[0]
        : null;
    }
    return Number(crop.createdBy) === Number(userId)
      ? (await this.enrich([crop]))[0]
      : null;
  }

  async findByField(
    field: string,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop[]> {
    const crops = await this.repository.find({ where: { field } });
    return this.filterByOwnership(crops, userId, role);
  }

  async findBySeason(
    season: CropSeason,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop[]> {
    const crops = await this.repository.find({ where: { season } });
    return this.filterByOwnership(crops, userId, role);
  }

  async findByStatus(
    status: CropStatus,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop[]> {
    const crops = await this.repository.find({ where: { status } });
    return this.filterByOwnership(crops, userId, role);
  }

  async create(dto: CreateCropDto, userId?: string): Promise<Crop> {
    if (!userId) throw new Error("User ID is required to create a crop");
    const numericUserId = parseInt(userId, 10);
    const user = await this.users.findOne({ where: { id: numericUserId } });
    const assignedSupervisorId = user?.assignedSupervisorId || null;

    const crop = this.repository.create({
      ...(dto as any),
      status: (dto as any).status || CropStatus.PLANNED,
      health: (dto as any).health ?? 100,
      estimatedBudget: (dto as any).estimatedBudget ?? 0,
      expectedYield: (dto as any).expectedYield ?? 0,
      createdBy: numericUserId,
      assignedSupervisorId,
      timelineStatus:
        assignedSupervisorId != null
          ? "requested"
          : (dto as any).timelineStatus,
    } as any) as unknown as Crop;
    return this.repository.save(crop);
  }

  async update(id: number, dto: UpdateCropDto): Promise<Crop> {
    const crop = await this.repository.findOne({ where: { id } });
    if (!crop) throw new Error(`Crop #${id} not found`);
    Object.assign(crop, dto);
    return this.repository.save(crop);
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.repository.delete({ id });
    return (result.affected || 0) > 0;
  }
}
