import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { UserRole } from "../common/enums/role.enum";
import {
  CreateWorkerFarmerRequestDto,
  CreateFarmerInvitationDto,
} from "./dto/create-request.dto";
import { RespondRequestDto } from "./dto/respond-request.dto";

@Injectable()
export class WorkerFarmerRequestsService {
  constructor(private readonly broadcastGateway: BroadcastGateway) {}

  private ensureStore() {
    if (!inMemoryStore.workerFarmerRequests) {
      inMemoryStore.workerFarmerRequests = [];
    }
    if (!inMemoryStore.users) {
      inMemoryStore.users = [];
    }
    if (!inMemoryStore.idCounters) {
      inMemoryStore.idCounters = {};
    }
    if (!inMemoryStore.idCounters.workerFarmerRequests) {
      inMemoryStore.idCounters.workerFarmerRequests = 0;
    }
  }

  async workerRequestsToFarmer(
    workerId: number,
    dto: CreateWorkerFarmerRequestDto,
  ) {
    this.ensureStore();

    const worker = inMemoryStore.users.find(
      (u: any) =>
        Number(u.id) === Number(workerId) && u.role === UserRole.WORKER,
    );
    if (!worker) {
      throw new NotFoundException("Worker not found");
    }

    const farmer = inMemoryStore.users.find(
      (u: any) =>
        Number(u.id) === Number(dto.farmerId) && u.role === UserRole.FARMER,
    );
    if (!farmer) {
      throw new NotFoundException("Farmer not found");
    }

    if (
      worker.assignedFarmerId &&
      Number(worker.assignedFarmerId) === Number(dto.farmerId)
    ) {
      throw new BadRequestException("You are already assigned to this farmer");
    }

    if (
      worker.assignedFarmerId &&
      Number(worker.assignedFarmerId) !== Number(dto.farmerId)
    ) {
      throw new BadRequestException(
        "You are already assigned to another farmer",
      );
    }

    const existingRequest = inMemoryStore.workerFarmerRequests.find(
      (r: any) =>
        Number(r.workerId) === Number(workerId) &&
        Number(r.farmerId) === Number(dto.farmerId) &&
        (r.status === "pending" || r.status === "accepted"),
    );
    if (existingRequest) {
      throw new BadRequestException(
        existingRequest.status === "accepted"
          ? "You already have an active relationship with this farmer"
          : "You already have a pending request with this farmer",
      );
    }

    const now = new Date().toISOString();
    const newRequest = {
      id: getNextId("workerFarmerRequests" as any),
      workerId: Number(workerId),
      workerName:
        worker.name ||
        `${worker.firstName || ""} ${worker.lastName || ""}`.trim(),
      workerEmail: worker.email || null,
      workerPhone: worker.phone || null,
      farmerId: Number(dto.farmerId),
      farmerName:
        farmer.name ||
        `${farmer.firstName || ""} ${farmer.lastName || ""}`.trim(),
      farmerLocation: farmer.farmerProfile?.location
        ? [
            farmer.farmerProfile.location.villageTown,
            farmer.farmerProfile.location.district,
            farmer.farmerProfile.location.state,
          ]
            .filter(Boolean)
            .join(", ")
        : farmer.field || farmer.location || null,
      status: "pending" as const,
      type: "worker_request",
      createdAt: now,
      updatedAt: now,
    };

    inMemoryStore.workerFarmerRequests.push(newRequest);
    await saveStore();
    this.broadcastGateway.broadcastWorkerFarmerRequestChange(
      "created",
      newRequest,
    );
    return newRequest;
  }

  async farmerInvitesWorker(farmerId: number, dto: CreateFarmerInvitationDto) {
    this.ensureStore();

    const farmer = inMemoryStore.users.find(
      (u: any) =>
        Number(u.id) === Number(farmerId) && u.role === UserRole.FARMER,
    );
    if (!farmer) {
      throw new NotFoundException("Farmer not found");
    }

    const identifier = String(dto.workerIdentifier || "").trim();
    if (!identifier) {
      throw new BadRequestException("Please enter the worker's email or phone number");
    }
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
    // Farmers type numbers as "98765 43210", "+91-9876543210" etc. Compare the
    // last 10 digits so formatting and the country code don't block a match.
    const phoneKey = (value: unknown) =>
      String(value || "").replace(/\D/g, "").slice(-10);
    const wantedPhone = phoneKey(identifier);

    const worker = inMemoryStore.users.find(
      (u: any) =>
        u.role === UserRole.WORKER &&
        ((isEmail &&
          u.email &&
          u.email.toLowerCase() === identifier.toLowerCase()) ||
          (!isEmail &&
            wantedPhone.length === 10 &&
            phoneKey(u.phone) === wantedPhone)),
    );

    if (!worker) {
      throw new NotFoundException(
        "No worker found with that email or phone number. Please verify the worker's registration.",
      );
    }

    if (
      worker.assignedFarmerId &&
      Number(worker.assignedFarmerId) === Number(farmerId)
    ) {
      throw new BadRequestException(
        "This worker is already assigned to your farm",
      );
    }

    if (
      worker.assignedFarmerId &&
      Number(worker.assignedFarmerId) !== Number(farmerId)
    ) {
      throw new BadRequestException(
        "This worker is already assigned to another farmer",
      );
    }

    const existingRequest = inMemoryStore.workerFarmerRequests.find(
      (r: any) =>
        Number(r.farmerId) === Number(farmerId) &&
        Number(r.workerId) === Number(worker.id) &&
        (r.status === "pending" || r.status === "accepted"),
    );
    if (existingRequest) {
      throw new BadRequestException(
        existingRequest.status === "accepted"
          ? "This worker is already assigned to your farm"
          : "You already have a pending invitation/request with this worker",
      );
    }

    const now = new Date().toISOString();
    const newRequest = {
      id: getNextId("workerFarmerRequests" as any),
      workerId: Number(worker.id),
      workerName:
        worker.name ||
        `${worker.firstName || ""} ${worker.lastName || ""}`.trim(),
      workerEmail: worker.email || null,
      workerPhone: worker.phone || null,
      farmerId: Number(farmerId),
      farmerName:
        farmer.name ||
        `${farmer.firstName || ""} ${farmer.lastName || ""}`.trim(),
      farmerLocation: farmer.farmerProfile?.location
        ? [
            farmer.farmerProfile.location.villageTown,
            farmer.farmerProfile.location.district,
            farmer.farmerProfile.location.state,
          ]
            .filter(Boolean)
            .join(", ")
        : farmer.field || farmer.location || null,
      status: "pending" as const,
      type: "farmer_invitation",
      createdAt: now,
      updatedAt: now,
    };

    inMemoryStore.workerFarmerRequests.push(newRequest);
    await saveStore();
    this.broadcastGateway.broadcastWorkerFarmerRequestChange(
      "created",
      newRequest,
    );
    return newRequest;
  }

  async getWorkerRequests(workerId: number) {
    this.ensureStore();
    return inMemoryStore.workerFarmerRequests.filter(
      (r: any) => Number(r.workerId) === Number(workerId),
    );
  }

  async getWorkerInvitations(workerId: number) {
    this.ensureStore();
    return inMemoryStore.workerFarmerRequests.filter(
      (r: any) =>
        Number(r.workerId) === Number(workerId) &&
        r.type === "farmer_invitation" &&
        r.status === "pending",
    );
  }

  async getFarmerRequests(farmerId: number) {
    this.ensureStore();
    return inMemoryStore.workerFarmerRequests.filter(
      (r: any) => Number(r.farmerId) === Number(farmerId),
    );
  }

  async getFarmerPendingRequests(farmerId: number) {
    this.ensureStore();
    return inMemoryStore.workerFarmerRequests.filter(
      (r: any) =>
        Number(r.farmerId) === Number(farmerId) &&
        r.status === "pending" &&
        r.type === "worker_request",
    );
  }

  async workerRespondToInvitation(
    requestId: number,
    workerId: number,
    dto: RespondRequestDto,
  ) {
    this.ensureStore();

    const request = inMemoryStore.workerFarmerRequests.find(
      (r: any) => Number(r.id) === Number(requestId),
    );
    if (!request) {
      throw new NotFoundException("Request not found");
    }
    if (Number(request.workerId) !== Number(workerId)) {
      throw new ForbiddenException(
        "You can only respond to your own invitations",
      );
    }
    if (request.type !== "farmer_invitation") {
      throw new BadRequestException("This is not a farmer invitation");
    }
    if (request.status !== "pending") {
      throw new BadRequestException("This request has already been processed");
    }

    const now = new Date().toISOString();
    const worker = inMemoryStore.users.find(
      (u: any) => Number(u.id) === Number(workerId),
    );

    if (dto.status === "accepted") {
      request.status = "accepted";
      request.updatedAt = now;

      if (worker) {
        worker.assignedFarmerId = Number(request.farmerId);
        worker.createdBy = Number(request.farmerId);
      }
    } else {
      request.status = "rejected";
      request.rejectionReason = dto.rejectionReason || "Declined by worker";
      request.updatedAt = now;
    }

    await saveStore();
    this.broadcastGateway.broadcastWorkerFarmerRequestChange(
      "updated",
      request,
    );
    if (worker) {
      this.broadcastGateway.broadcastUserChange("updated", worker);
    }
    return request;
  }

  async farmerRespondToRequest(
    requestId: number,
    farmerId: number,
    dto: RespondRequestDto,
  ) {
    this.ensureStore();

    const request = inMemoryStore.workerFarmerRequests.find(
      (r: any) => Number(r.id) === Number(requestId),
    );
    if (!request) {
      throw new NotFoundException("Request not found");
    }
    if (Number(request.farmerId) !== Number(farmerId)) {
      throw new ForbiddenException(
        "You can only respond to requests sent to you",
      );
    }
    if (request.status !== "pending") {
      throw new BadRequestException("This request has already been processed");
    }

    const now = new Date().toISOString();
    const worker = inMemoryStore.users.find(
      (u: any) => Number(u.id) === Number(request.workerId),
    );

    if (dto.status === "accepted") {
      request.status = "accepted";
      request.updatedAt = now;

      if (worker) {
        worker.assignedFarmerId = Number(farmerId);
        worker.createdBy = Number(farmerId);
      }
    } else {
      request.status = "rejected";
      request.rejectionReason = dto.rejectionReason || "Declined by farmer";
      request.updatedAt = now;
    }

    await saveStore();
    this.broadcastGateway.broadcastWorkerFarmerRequestChange(
      "updated",
      request,
    );
    if (worker) {
      this.broadcastGateway.broadcastUserChange("updated", worker);
    }
    return request;
  }

  async cancelRequest(requestId: number, userId: number, userRole: string) {
    this.ensureStore();

    const request = inMemoryStore.workerFarmerRequests.find(
      (r: any) => Number(r.id) === Number(requestId),
    );
    if (!request) {
      throw new NotFoundException("Request not found");
    }

    const isWorker =
      Number(request.workerId) === Number(userId) &&
      userRole === UserRole.WORKER;
    const isFarmer =
      Number(request.farmerId) === Number(userId) &&
      userRole === UserRole.FARMER;

    if (!isWorker && !isFarmer) {
      throw new ForbiddenException("Not authorized to cancel this request");
    }

    if (request.status !== "pending") {
      throw new BadRequestException("Only pending requests can be cancelled");
    }

    request.status = "cancelled";
    request.updatedAt = new Date().toISOString();

    await saveStore();
    this.broadcastGateway.broadcastWorkerFarmerRequestChange(
      "updated",
      request,
    );
    return request;
  }
}
