import { Injectable } from "@nestjs/common";
import { SecurityEventsRepository } from "./security-events.repository";
import { SecurityEventType } from "./entities/security-event.entity";

@Injectable()
export class SecurityEventsService {
  constructor(private readonly repository: SecurityEventsRepository) {}

  async getAll() {
    return this.repository.findAll();
  }

  async record(data: {
    eventType: SecurityEventType;
    endpoint: string;
    method: string;
    statusCode: number;
    description: string;
    userId?: string;
    ipAddress?: string;
  }) {
    return this.repository.record(data);
  }
}
