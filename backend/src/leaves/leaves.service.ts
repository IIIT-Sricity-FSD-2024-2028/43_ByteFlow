import {
  BadRequestException,
  Injectable,
  Inject,
  forwardRef,
  Optional,
} from "@nestjs/common";
import { LeavesRepository, ApplyLeaveDto } from "./leaves.repository";
import { Leave } from "./entities/leave.entity";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { ClockService } from "../common/clock/clock.service";
import { assertDateOrder, assertIsoDate } from "../common/validation/domain-validation";

const LEAVE_WINDOW_DAYS = 60;
const MAX_LEAVE_LENGTH_DAYS = 30;

function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

@Injectable()
export class LeavesService {
  constructor(
    private readonly repository: LeavesRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
    @Optional() private readonly clock?: ClockService,
  ) {}

  async apply(dto: ApplyLeaveDto): Promise<Leave> {
    const startDate = assertIsoDate(dto.startDate, "Start date", { required: true })!;
    const endDate = assertIsoDate(dto.endDate, "End date", { required: true })!;
    assertDateOrder(startDate, "Start date", endDate, "End date");

    const tomorrow = addDays(this.clock?.today() ?? new Date().toISOString().slice(0, 10), 1);
    const lastAllowedDate = addDays(tomorrow, LEAVE_WINDOW_DAYS - 1);
    if (startDate < tomorrow || startDate > lastAllowedDate || endDate > lastAllowedDate) {
      throw new BadRequestException("Leave dates must be from tomorrow through the next 60 days.");
    }
    if (endDate > addDays(startDate, MAX_LEAVE_LENGTH_DAYS - 1)) {
      throw new BadRequestException("A leave request cannot exceed 30 days.");
    }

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
