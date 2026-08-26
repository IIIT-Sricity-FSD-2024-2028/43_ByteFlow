import { Injectable } from "@nestjs/common";
import {
  InspectionRequest,
  RequestStatus,
} from "./entities/inspection-request.entity";
import {
  CreateInspectionRequestDto,
  UpdateInspectionRequestDto,
} from "./dto/inspection-request.dto";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

@Injectable()
export class InspectionRequestRepository {
  async findAll(): Promise<InspectionRequest[]> {
    return [...inMemoryStore.inspectionRequests];
  }

  async findById(id: number): Promise<InspectionRequest | null> {
    return inMemoryStore.inspectionRequests.find((r) => r.id === id) || null;
  }

  async findByFarmer(farmerId: number): Promise<InspectionRequest[]> {
    return inMemoryStore.inspectionRequests.filter(
      (r) => r.farmerId === farmerId,
    );
  }

  async findBySupervisor(supervisorId: number): Promise<InspectionRequest[]> {
    return inMemoryStore.inspectionRequests.filter(
      (r) =>
        r.status === RequestStatus.PENDING ||
        r.supervisorId === supervisorId ||
        r.respondedBy === supervisorId,
    );
  }

  async findPendingBySupervisor(
    supervisorId: number,
  ): Promise<InspectionRequest[]> {
    return inMemoryStore.inspectionRequests.filter(
      (r) => r.status === RequestStatus.PENDING,
    );
  }

  async create(
    dto: CreateInspectionRequestDto,
    farmerId: number,
    farmerName: string,
    supervisorId: number,
  ): Promise<InspectionRequest> {
    const id = getNextId("inspectionRequests");
    const request: any = {
      id,
      farmerId,
      farmerName,
      supervisorId,
      requestType: dto.requestType,
      status: RequestStatus.PENDING,
      message: dto.message || null,
      preferredDate: dto.preferredDate || null,
      farmName: dto.farmName || null,
      farmId: dto.farmId || null,
      createdAt: new Date(),
    };
    inMemoryStore.inspectionRequests.push(request);
    await saveStore();
    return request;
  }

  async update(
    id: number,
    dto: UpdateInspectionRequestDto,
  ): Promise<InspectionRequest> {
    const index = inMemoryStore.inspectionRequests.findIndex(
      (r) => r.id === id,
    );
    if (index === -1) throw new Error(`Inspection request #${id} not found`);

    inMemoryStore.inspectionRequests[index] = {
      ...inMemoryStore.inspectionRequests[index],
      ...dto,
    };
    await saveStore();
    return inMemoryStore.inspectionRequests[index];
  }

  async delete(id: number): Promise<boolean> {
    const index = inMemoryStore.inspectionRequests.findIndex(
      (r) => r.id === id,
    );
    if (index === -1) return false;
    inMemoryStore.inspectionRequests.splice(index, 1);
    await saveStore();
    return true;
  }
}
