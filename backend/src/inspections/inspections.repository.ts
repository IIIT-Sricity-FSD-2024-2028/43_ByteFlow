import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { Inspection, InspectionStatus } from "./entities/inspection.entity";
import { CreateInspectionDto, UpdateInspectionDto } from "./dto/inspection.dto";
import { UserRole } from "../common/enums/role.enum";

@Injectable()
export class InspectionsRepository {
  constructor(
    @InjectRepository(Inspection)
    private readonly repository: Repository<Inspection>,
  ) {}

  async findAll(userId?: number, role?: UserRole): Promise<Inspection[]> {
    if (role === UserRole.ADMIN || role === UserRole.SUPERVISOR) {
      return this.repository.find({ order: { createdAt: "DESC" } });
    }
    if (userId) {
      // A farmer sees inspections recorded against their farm (farmerId) and,
      // defensively, any inspection they authored themselves.
      return this.repository.find({
        where: [{ farmerId: userId }, { createdBy: userId }],
        order: { createdAt: "DESC" },
      });
    }
    return this.repository.find({ order: { createdAt: "DESC" } });
  }

  async findById(id: number): Promise<Inspection | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByFarm(farmId: string): Promise<Inspection[]> {
    return this.repository.find({ where: { farmId }, order: { createdAt: "DESC" } });
  }

  async findByStatus(status: InspectionStatus): Promise<Inspection[]> {
    return this.repository.find({ where: { status }, order: { createdAt: "DESC" } });
  }

  async findByCreator(userId: number): Promise<Inspection[]> {
    return this.repository.find({ where: { createdBy: userId }, order: { createdAt: "DESC" } });
  }

  /** Run `work` in one transaction (joins the caller's transaction manager). */
  async withTransaction<T>(
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    return this.repository.manager.transaction(work);
  }

  async create(dto: CreateInspectionDto, userId?: number): Promise<Inspection> {
    return this.createWithin(this.repository.manager, dto, userId);
  }

  /** Persist a report using the caller's transaction/manager. */
  async createWithin(
    manager: EntityManager,
    dto: CreateInspectionDto,
    userId?: number,
  ): Promise<Inspection> {
    const repo = manager.getRepository(Inspection);
    const numericFarmId =
      dto.farmId !== undefined && dto.farmId !== null && /^\d+$/.test(String(dto.farmId))
        ? Number(dto.farmId)
        : null;
    const inspection = repo.create({
      ...(dto as any),
      farmerId: (dto as any).farmerId ?? numericFarmId,
      status: (dto as any).status || InspectionStatus.DRAFT,
      createdBy: userId ?? null,
    } as any) as unknown as Inspection;
    return repo.save(inspection);
  }

  async update(id: number, dto: UpdateInspectionDto): Promise<Inspection> {
    const inspection = await this.findById(id);
    if (!inspection) throw new Error(`Inspection #${id} not found`);
    Object.assign(inspection, dto);
    return this.repository.save(inspection);
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.repository.delete({ id });
    return (result.affected || 0) > 0;
  }
}
