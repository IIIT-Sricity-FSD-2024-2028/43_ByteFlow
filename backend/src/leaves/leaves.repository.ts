import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Leave } from "./entities/leave.entity";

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

  async approve(id: number, approverId: number): Promise<Leave> {
    const leave = await this.repository.findOne({ where: { id } });
    if (!leave) throw new Error("Leave not found");
    leave.status = "approved";
    leave.approverId = approverId;
    leave.approvedAt = new Date();
    return this.repository.save(leave);
  }

  async reject(id: number, approverId: number): Promise<Leave> {
    const leave = await this.repository.findOne({ where: { id } });
    if (!leave) throw new Error("Leave not found");
    leave.status = "rejected";
    leave.approverId = approverId;
    return this.repository.save(leave);
  }
}
