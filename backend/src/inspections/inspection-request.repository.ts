import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import {
  InspectionRequest,
  RequestStatus,
} from "./entities/inspection-request.entity";
import {
  CreateInspectionRequestDto,
  UpdateInspectionRequestDto,
} from "./dto/inspection-request.dto";

@Injectable()
export class InspectionRequestRepository {
  constructor(
    @InjectRepository(InspectionRequest)
    private readonly repository: Repository<InspectionRequest>,
  ) {}

  /** Run `work` in one transaction (joins the caller's transaction manager). */
  async withTransaction<T>(
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    return this.repository.manager.transaction(work);
  }

  async findAll(): Promise<InspectionRequest[]> {
    return this.repository.find({ order: { createdAt: "DESC" } });
  }

  async findById(id: number): Promise<InspectionRequest | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByFarmer(farmerId: number): Promise<InspectionRequest[]> {
    return this.repository.find({
      where: { farmerId },
      order: { createdAt: "DESC" },
    });
  }

  /**
   * A supervisor sees the requests routed to them plus any they already
   * responded to. Historically this returned every pending request in the
   * system, which leaked other supervisors' queues.
   */
  async findBySupervisor(supervisorId: number): Promise<InspectionRequest[]> {
    return this.repository.find({
      where: [{ supervisorId }, { respondedBy: supervisorId }],
      order: { createdAt: "DESC" },
    });
  }

  async findPendingBySupervisor(
    supervisorId: number,
  ): Promise<InspectionRequest[]> {
    return this.repository.find({
      where: { status: RequestStatus.PENDING, supervisorId },
      order: { createdAt: "DESC" },
    });
  }

  /**
   * Duplicate-pending rule: same farmer + same farm_name + same
   * preferred_date while an earlier request is still pending.
   *
   * NULL handling is "null equals null, exactly": PostgreSQL's
   * `IS NOT DISTINCT FROM` treats two NULLs as equal and a NULL against a
   * concrete value as different. A missing farm/date therefore only blocks
   * an identical missing farm/date request — it is never a wildcard that
   * blocks every request.
   */
  async findPendingDuplicate(
    farmerId: number,
    farmName: string | null,
    preferredDate: string | null,
  ): Promise<InspectionRequest | null> {
    return this.repository
      .createQueryBuilder("r")
      .where("r.farmer_id = :farmerId", { farmerId })
      .andWhere("r.status = :status", { status: RequestStatus.PENDING })
      .andWhere("r.farm_name IS NOT DISTINCT FROM :farmName", {
        farmName: farmName ?? null,
      })
      .andWhere("r.preferred_date IS NOT DISTINCT FROM :preferredDate", {
        preferredDate: preferredDate ?? null,
      })
      .getOne();
  }

  async create(
    dto: CreateInspectionRequestDto,
    farmerId: number,
    farmerName: string,
    supervisorId: number,
  ): Promise<InspectionRequest> {
    const request = this.repository.create({
      farmerId,
      farmerName,
      supervisorId,
      requestType: (dto as any).requestType,
      status: RequestStatus.PENDING,
      message: (dto as any).message || null,
      preferredDate: (dto as any).preferredDate || null,
      farmName: (dto as any).farmName || null,
      farmId: (dto as any).farmId ? String((dto as any).farmId) : null,
    });
    return this.repository.save(request);
  }

  async update(
    id: number,
    dto: UpdateInspectionRequestDto,
  ): Promise<InspectionRequest> {
    const request = await this.findById(id);
    if (!request) throw new Error(`Inspection request #${id} not found`);
    Object.assign(request, dto);
    return this.repository.save(request);
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.repository.delete({ id });
    return (result.affected || 0) > 0;
  }
}
