import { Injectable } from "@nestjs/common";
import { Leave } from "./entities/leave.entity";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

export interface ApplyLeaveDto {
  userId: number;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
}

@Injectable()
export class LeavesRepository {
  async findByUser(userId: number): Promise<Leave[]> {
    return inMemoryStore.leaves.filter((l) => l.userId === userId);
  }

  async findPending(): Promise<Leave[]> {
    return inMemoryStore.leaves.filter((l) => l.status === "pending");
  }

  async apply(dto: ApplyLeaveDto): Promise<Leave> {
    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);
    const totalDays =
      Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    const id = getNextId("leaves");
    const leave: any = {
      id,
      userId: dto.userId,
      leaveType: dto.leaveType,
      startDate: dto.startDate,
      endDate: dto.endDate,
      totalDays,
      reason: dto.reason,
      status: "pending",
      createdAt: new Date(),
    };
    inMemoryStore.leaves.push(leave);
    await saveStore();
    return leave;
  }

  async approve(id: number, approverId: number): Promise<Leave> {
    const index = inMemoryStore.leaves.findIndex((l) => l.id === id);
    if (index === -1) throw new Error("Leave not found");

    inMemoryStore.leaves[index].status = "approved";
    inMemoryStore.leaves[index].approverId = approverId;
    inMemoryStore.leaves[index].approvedAt = new Date().toISOString();
    await saveStore();
    return inMemoryStore.leaves[index];
  }

  async reject(id: number, approverId: number): Promise<Leave> {
    const index = inMemoryStore.leaves.findIndex((l) => l.id === id);
    if (index === -1) throw new Error("Leave not found");

    inMemoryStore.leaves[index].status = "rejected";
    inMemoryStore.leaves[index].approverId = approverId;
    await saveStore();
    return inMemoryStore.leaves[index];
  }
}
