import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { Leave } from "./entities/leave.entity";
import { User } from "../users/entities/user.entity";
import { UserRole } from "../common/enums/role.enum";

export interface ApplyLeaveDto {
  userId: number;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
}

@Injectable()
export class LeavesRepository {
  constructor(
    @InjectRepository(Leave)
    private readonly repository: Repository<Leave>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  async findByUser(userId: number): Promise<Leave[]> {
    return this.repository.find({
      where: { userId },
      order: { createdAt: "DESC" },
    });
  }

  async findPending(): Promise<Leave[]> {
    return this.repository.find({
      where: { status: "pending" },
      order: { createdAt: "DESC" },
    });
  }

  async findPendingForFarmer(farmerId: number): Promise<Leave[]> {
    const workers = await this.users.find({
      where: [
        { role: UserRole.WORKER, assignedFarmerId: farmerId },
        { role: UserRole.WORKER, createdBy: farmerId },
      ],
      select: { id: true },
    });
    const workerIds = workers.map((worker) => Number(worker.id));
    if (!workerIds.length) return [];
    return this.repository.find({
      where: { status: "pending", userId: In(workerIds) },
      order: { createdAt: "DESC" },
    });
  }

  private async assertWorkerBelongsToFarmer(
    workerId: number,
    farmerId: number,
  ): Promise<void> {
    const worker = await this.users.findOne({
      where: [
        { id: workerId, role: UserRole.WORKER, assignedFarmerId: farmerId },
        { id: workerId, role: UserRole.WORKER, createdBy: farmerId },
      ],
      select: { id: true },
    });
    if (!worker) {
      throw new ForbiddenException("You can only manage leave for your own workers.");
    }
  }

  async apply(dto: ApplyLeaveDto): Promise<Leave> {
    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);
    const totalDays =
      Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    const leave = this.repository.create({
      userId: dto.userId,
      leaveType: dto.leaveType,
      startDate: dto.startDate,
      endDate: dto.endDate,
      totalDays,
      reason: dto.reason,
      status: "pending",
    });
    return this.repository.save(leave);
  }

  async approve(
    id: number,
    approverId: number,
    farmerId?: number,
  ): Promise<Leave> {
    const leave = await this.repository.findOne({ where: { id } });
    if (!leave) throw new NotFoundException("Leave not found");
    if (farmerId !== undefined) {
      await this.assertWorkerBelongsToFarmer(leave.userId, farmerId);
    }
    if (leave.status !== "pending") {
      throw new ForbiddenException("Only pending leave requests can be approved.");
    }
    leave.status = "approved";
    leave.approverId = approverId;
    leave.approvedAt = new Date();
    return this.repository.save(leave);
  }

  async reject(
    id: number,
    approverId: number,
    farmerId?: number,
  ): Promise<Leave> {
    const leave = await this.repository.findOne({ where: { id } });
    if (!leave) throw new NotFoundException("Leave not found");
    if (farmerId !== undefined) {
      await this.assertWorkerBelongsToFarmer(leave.userId, farmerId);
    }
    if (leave.status !== "pending") {
      throw new ForbiddenException("Only pending leave requests can be rejected.");
    }
    leave.status = "rejected";
    leave.approverId = approverId;
    return this.repository.save(leave);
  }
}
