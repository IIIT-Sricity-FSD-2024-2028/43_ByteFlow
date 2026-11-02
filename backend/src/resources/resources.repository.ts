import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Resource, ResourceType } from "./entities/resource.entity";
import { CreateResourceDto } from "./dto/create-resource.dto";
import { UpdateResourceDto } from "./dto/update-resource.dto";
import { UserRole } from "../common/enums/role.enum";

@Injectable()
export class ResourcesRepository {
  constructor(
    @InjectRepository(Resource)
    private readonly repository: Repository<Resource>,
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

  /** Admins and supervisors get the farm-wide inventory view. */
  private canSeeAll(role?: UserRole): boolean {
    return this.isAdminRole(role) || role === UserRole.SUPERVISOR;
  }

  async findAll(userId?: number, role?: UserRole): Promise<Resource[]> {
    if (this.canSeeAll(role)) {
      return this.repository.find({ order: { createdAt: "DESC" } });
    }
    if (userId) {
      return this.repository.find({
        where: { createdBy: userId },
        order: { createdAt: "DESC" },
      });
    }
    return [];
  }

  async findById(
    id: number,
    userId?: number,
    role?: UserRole,
  ): Promise<Resource | null> {
    const resource = await this.repository.findOne({ where: { id } });
    if (!resource) return null;
    if (this.canSeeAll(role)) return resource;
    if (!userId) return null;
    return resource.createdBy === userId ? resource : null;
  }

  async findByType(
    type: ResourceType,
    userId?: number,
    role?: UserRole,
  ): Promise<Resource[]> {
    if (this.canSeeAll(role)) {
      return this.repository.find({ where: { type }, order: { createdAt: "DESC" } });
    }
    if (!userId) return [];
    return this.repository.find({
      where: { type, createdBy: userId },
      order: { createdAt: "DESC" },
    });
  }

  async findPesticides(
    userId?: number,
    role?: UserRole,
  ): Promise<Resource[]> {
    return this.findByType(ResourceType.PESTICIDE, userId, role);
  }

  async findFertilizers(
    userId?: number,
    role?: UserRole,
  ): Promise<Resource[]> {
    return this.findByType(ResourceType.FERTILIZER, userId, role);
  }

  async findLowStock(
    userId?: number,
    role?: UserRole,
  ): Promise<Resource[]> {
    const qb = this.repository
      .createQueryBuilder("r")
      .where("r.quantity <= r.threshold");
    if (!this.canSeeAll(role)) {
      if (!userId) return [];
      qb.andWhere("r.created_by = :userId", { userId });
    }
    return qb.orderBy("r.created_at", "DESC").getMany();
  }

  async create(dto: CreateResourceDto, userId?: number): Promise<Resource> {
    const resource = this.repository.create({
      ...(dto as any),
      status: Number((dto as any).quantity) <= Number((dto as any).threshold) ? "low" : "good",
      createdBy: userId || 1,
    } as any) as unknown as Resource;
    return this.repository.save(resource);
  }

  async update(id: number, dto: UpdateResourceDto): Promise<Resource> {
    const resource = await this.repository.findOne({ where: { id } });
    if (!resource) throw new Error(`Resource #${id} not found`);
    Object.assign(resource, dto);
    const data = dto as any;
    if (data.quantity !== undefined || data.threshold !== undefined) {
      resource.status =
        Number(resource.quantity) <= Number(resource.threshold) ? "low" : "good";
    }
    return this.repository.save(resource);
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.repository.delete({ id });
    return (result.affected || 0) > 0;
  }
}
