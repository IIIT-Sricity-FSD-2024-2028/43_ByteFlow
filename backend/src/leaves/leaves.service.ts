import { Injectable, Inject, forwardRef } from "@nestjs/common";
import { LeavesRepository, ApplyLeaveDto } from "./leaves.repository";
import { Leave } from "./entities/leave.entity";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

@Injectable()
export class LeavesService {
  constructor(
    private readonly repository: LeavesRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

  async apply(dto: ApplyLeaveDto): Promise<Leave> {
    const leave = await this.repository.apply(dto);
    this.broadcastGateway.notifyRole("Admin", "leaves:change", {
      action: "created",
      data: leave,
    });
    return leave;
  }
  async getByUser(userId: number): Promise<Leave[]> {
    return this.repository.findByUser(userId);
  }
  async getPending(farmerId?: number): Promise<Leave[]> {
    return farmerId === undefined
      ? this.repository.findPending()
      : this.repository.findPendingForFarmer(farmerId);
  }
  async approve(
    id: number,
    approverId: number,
    farmerId?: number,
  ): Promise<Leave> {
    const leave = await this.repository.approve(id, approverId, farmerId);
    this.broadcastGateway.notifyRole("Admin", "leaves:change", {
      action: "updated",
      data: leave,
    });
    return leave;
  }
  async reject(
    id: number,
    approverId: number,
    farmerId?: number,
  ): Promise<Leave> {
    const leave = await this.repository.reject(id, approverId, farmerId);
    this.broadcastGateway.notifyRole("Admin", "leaves:change", {
      action: "updated",
      data: leave,
    });
    return leave;
  }
}
