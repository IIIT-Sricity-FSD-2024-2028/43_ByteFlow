import { Injectable, Inject, forwardRef } from "@nestjs/common";
import { WagesRepository, CreateWageDto } from "./wages.repository";
import { Wage } from "./entities/wage.entity";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

@Injectable()
export class WagesService {
  constructor(
    private readonly repository: WagesRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

  async calculate(dto: CreateWageDto, userId?: number): Promise<Wage> {
    const wage = await this.repository.calculate(dto, userId);
    this.broadcastGateway.notifyRole("SUPERUSER", "wages:change", {
      action: "created",
      data: wage,
    });
    return wage;
  }
  async getByUser(userId: number): Promise<Wage[]> {
    return this.repository.findByUser(userId);
  }
  async markAsPaid(id: number): Promise<Wage> {
    const wage = await this.repository.markAsPaid(id);
    this.broadcastGateway.notifyRole("SUPERUSER", "wages:change", {
      action: "updated",
      data: wage,
    });
    return wage;
  }
}
