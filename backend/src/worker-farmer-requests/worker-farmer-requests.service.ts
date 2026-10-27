import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { UserRole } from "../common/enums/role.enum";
import {
  CreateWorkerFarmerRequestDto,
  CreateFarmerInvitationDto,
} from "./dto/create-request.dto";
import { RespondRequestDto } from "./dto/respond-request.dto";
import { WorkerFarmerRequest } from "./entities/worker-farmer-request.entity";
import { User } from "../users/entities/user.entity";

@Injectable()
export class WorkerFarmerRequestsService {
  constructor(
    private readonly broadcastGateway: BroadcastGateway,
    @InjectRepository(WorkerFarmerRequest)
    private readonly repository: Repository<WorkerFarmerRequest>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  private displayName(user: any): string {
    return (
      user?.name ||
      `${user?.firstName || ""} ${user?.lastName || ""}`.trim() ||
      `User #${user?.id}`
    );
  }

  private locationOf(user: any): string | null {
    return user?.farmerProfile?.location
      ? [
          user.farmerProfile.location.villageTown,
          user.farmerProfile.location.district,
          user.farmerProfile.location.state,
        ]
          .filter(Boolean)
          .join(", ")
      : user?.field || null;
  }

  async workerRequestsToFarmer(
    workerId: number,
    dto: CreateWorkerFarmerRequestDto,
  ) {
    const worker = await this.users.findOne({
      where: { id: workerId, role: UserRole.WORKER as any },
    });
    if (!worker) throw new NotFoundException("Worker not found");

    const farmer = await this.users.findOne({
      where: { id: dto.farmerId, role: UserRole.FARMER as any },
    });
    if (!farmer) throw new NotFoundException("Farmer not found");

    if (worker.assignedFarmerId) {
      if (Number(worker.assignedFarmerId) === Number(dto.farmerId)) {
        throw new BadRequestException("You are already assigned to this farmer");
      }
      throw new BadRequestException("You are already assigned to another farmer");
    }

    const existingRequest = await this.repository.findOne({
      where: [
        { workerId, farmerId: dto.farmerId, status: "pending" as any },
        { workerId, farmerId: dto.farmerId, status: "accepted" as any },
      ],
    });
    if (existingRequest) {
      throw new BadRequestException(
        existingRequest.status === "accepted"
          ? "You already have an active relationship with this farmer"
          : "You already have a pending request with this farmer",
      );
    }

    const request = this.repository.create({
      workerId: Number(workerId),
      workerName: this.displayName(worker),
      workerEmail: worker.email || null,
      workerPhone: worker.phone || null,
      farmerId: Number(dto.farmerId),
      farmerName: this.displayName(farmer),
      farmerLocation: this.locationOf(farmer),
      status: "pending",
      type: "worker_request",
    } as any);
    const saved = await this.repository.save(request);
    this.broadcastGateway.broadcastWorkerFarmerRequestChange("created", saved);
    return saved;
  }

  async farmerInvitesWorker(
    farmerId: number,
    dto: CreateFarmerInvitationDto,
  ) {
    const farmer = await this.users.findOne({
      where: { id: farmerId, role: UserRole.FARMER as any },
    });
    if (!farmer) throw new NotFoundException("Farmer not found");
    const dailyWageRate = Number(dto.dailyWageRate);
    if (!Number.isFinite(dailyWageRate) || dailyWageRate <= 0) {
      throw new BadRequestException("Please enter a valid daily wage rate");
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

    const worker = await this.users
      .createQueryBuilder("u")
      .where("u.role = :role", { role: UserRole.WORKER })
      .andWhere(
        isEmail
          ? "lower(u.email) = lower(:identifier)"
          : "RIGHT(regexp_replace(u.phone, '\\D', '', 'g'), 10) = :wantedPhone",
        isEmail ? { identifier } : { wantedPhone },
      )
      .getOne();

    if (!worker) {
      throw new NotFoundException(
        "No worker found with that email or phone number. Please verify the worker's registration.",
      );
    }

    if (worker.assignedFarmerId) {
      if (Number(worker.assignedFarmerId) === Number(farmerId)) {
        throw new BadRequestException(
          "This worker is already assigned to your farm",
        );
      }
      throw new BadRequestException(
        "This worker is already assigned to another farmer",
      );
    }

    const existingRequest = await this.repository.findOne({
      where: [
        { farmerId, workerId: worker.id, status: "pending" as any },
        { farmerId, workerId: worker.id, status: "accepted" as any },
      ],
    });
    if (existingRequest) {
      throw new BadRequestException(
        existingRequest.status === "accepted"
          ? "This worker is already assigned to your farm"
          : "You already have a pending invitation/request with this worker",
      );
    }

    const request = this.repository.create({
      workerId: Number(worker.id),
      workerName: this.displayName(worker),
      workerEmail: worker.email || null,
      workerPhone: worker.phone || null,
      farmerId: Number(farmerId),
      farmerName: this.displayName(farmer),
      farmerLocation: this.locationOf(farmer),
      status: "pending",
      type: "farmer_invitation",
      dailyWageRate,
    } as any);
    const saved = await this.repository.save(request);
    this.broadcastGateway.broadcastWorkerFarmerRequestChange("created", saved);
    return saved;
  }

  async getWorkerRequests(workerId: number) {
    return this.repository.find({
      where: { workerId },
      order: { createdAt: "DESC" },
    });
  }

  async getWorkerInvitations(workerId: number) {
    return this.repository.find({
      where: {
        workerId,
        type: "farmer_invitation" as any,
        status: "pending" as any,
      },
      order: { createdAt: "DESC" },
    });
  }

  async getFarmerRequests(farmerId: number) {
    return this.repository.find({
      where: { farmerId },
      order: { createdAt: "DESC" },
    });
  }

  async getFarmerPendingRequests(farmerId: number) {
    return this.repository.find({
      where: {
        farmerId,
        status: "pending" as any,
        type: "worker_request" as any,
      },
      order: { createdAt: "DESC" },
    });
  }

  async workerRespondToInvitation(
    requestId: number,
    workerId: number,
    dto: RespondRequestDto,
  ) {
    const { request, worker } = await this.dataSource.transaction(
      async (manager) => {
        const repo = manager.getRepository(WorkerFarmerRequest);
        const request = await repo.findOne({
          where: { id: requestId },
          lock: { mode: "pessimistic_write" },
        });
        if (!request) throw new NotFoundException("Request not found");
        if (Number(request.workerId) !== Number(workerId)) {
          throw new ForbiddenException(
            "You can only respond to your own invitations",
          );
        }
        if (request.type !== ("farmer_invitation" as any)) {
          throw new BadRequestException("This is not a farmer invitation");
        }
        if (request.status !== "pending") {
          throw new BadRequestException("This request has already been processed");
        }

        const users = manager.getRepository(User);
        const worker = await users.findOne({ where: { id: workerId } });
        if (dto.status === "accepted") {
          if (worker?.assignedFarmerId) {
            throw new BadRequestException(
              "You are already assigned to a farmer",
            );
          }
          request.status = "accepted";
          if (worker) {
            worker.assignedFarmerId = Number(request.farmerId);
            worker.createdBy = Number(request.farmerId);
            if (Number(request.dailyWageRate) > 0) worker.dailyWageRate = Number(request.dailyWageRate);
            await users.save(worker);
          }
        } else {
          request.status = "rejected";
          request.rejectionReason = dto.rejectionReason || "Declined by worker";
        }
        return { request: await repo.save(request), worker };
      },
    );

    this.broadcastGateway.broadcastWorkerFarmerRequestChange("updated", request);
    if (worker) this.broadcastGateway.broadcastUserChange("updated", worker);
    return request;
  }

  async farmerRespondToRequest(
    requestId: number,
    farmerId: number,
    dto: RespondRequestDto,
  ) {
    const { request, worker } = await this.dataSource.transaction(
      async (manager) => {
        const repo = manager.getRepository(WorkerFarmerRequest);
        const request = await repo.findOne({
          where: { id: requestId },
          lock: { mode: "pessimistic_write" },
        });
        if (!request) throw new NotFoundException("Request not found");
        if (Number(request.farmerId) !== Number(farmerId)) {
          throw new ForbiddenException(
            "You can only respond to requests sent to you",
          );
        }
        if (request.status !== "pending") {
          throw new BadRequestException("This request has already been processed");
        }

        const users = manager.getRepository(User);
        const worker = await users.findOne({ where: { id: request.workerId } });
        if (dto.status === "accepted") {
          if (worker?.assignedFarmerId) {
            throw new BadRequestException(
              "This worker is already assigned to a farmer",
            );
          }
          request.status = "accepted";
          if (worker) {
            worker.assignedFarmerId = Number(farmerId);
            worker.createdBy = Number(farmerId);
            await users.save(worker);
          }
        } else {
          request.status = "rejected";
          request.rejectionReason = dto.rejectionReason || "Declined by farmer";
        }
        return { request: await repo.save(request), worker };
      },
    );

    this.broadcastGateway.broadcastWorkerFarmerRequestChange("updated", request);
    if (worker) this.broadcastGateway.broadcastUserChange("updated", worker);
    return request;
  }

  async cancelRequest(requestId: number, userId: number, userRole: string) {
    const request = await this.repository.findOne({ where: { id: requestId } });
    if (!request) throw new NotFoundException("Request not found");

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
    const saved = await this.repository.save(request);
    this.broadcastGateway.broadcastWorkerFarmerRequestChange("updated", saved);
    return saved;
  }
}
