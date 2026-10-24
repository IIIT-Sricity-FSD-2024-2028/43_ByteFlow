import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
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

  async findBySupervisor(supervisorId: number): Promise<InspectionRequest[]> {
    return this.repository
      .createQueryBuilder("r")
      .where(
        "r.status = :pending OR r.supervisor_id = :supervisorId OR r.responded_by = :supervisorId",
        { pending: RequestStatus.PENDING, supervisorId },
      )
      .orderBy("r.created_at", "DESC")
      .getMany();
  }

  async findPendingBySupervisor(
    supervisorId: number,
  ): Promise<InspectionRequest[]> {
    return this.repository.find({
      where: { status: RequestStatus.PENDING },
      order: { createdAt: "DESC" },
    });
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
