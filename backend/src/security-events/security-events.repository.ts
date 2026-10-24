import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  SecurityEvent,
  SecurityEventType,
} from "./entities/security-event.entity";

@Injectable()
export class SecurityEventsRepository {
  constructor(
    @InjectRepository(SecurityEvent)
    private readonly repository: Repository<SecurityEvent>,
  ) {}

  async findAll(): Promise<SecurityEvent[]> {
    return this.repository.find({ order: { timestamp: "DESC" } });
  }

  async record(data: {
    eventType: SecurityEventType;
    endpoint: string;
    method: string;
    statusCode: number;
    description: string;
    userId?: string;
    ipAddress?: string;
  }): Promise<SecurityEvent> {
    const event = this.repository.create({
      ...data,
      userId: data.userId !== undefined && data.userId !== null ? String(data.userId) : null,
      timestamp: new Date(),
    } as any) as unknown as SecurityEvent;
    return this.repository.save(event);
  }
}
