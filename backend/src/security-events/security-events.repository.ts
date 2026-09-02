import { Injectable } from "@nestjs/common";
import {
  SecurityEvent,
  SecurityEventType,
} from "./entities/security-event.entity";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

@Injectable()
export class SecurityEventsRepository {
  async findAll(): Promise<SecurityEvent[]> {
    return [...(inMemoryStore.securityEvents || [])];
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
    if (!inMemoryStore.securityEvents) {
      inMemoryStore.securityEvents = [];
    }

    const event: SecurityEvent = {
      id: getNextId("securityEvents"),
      timestamp: new Date(),
      eventType: data.eventType,
      endpoint: data.endpoint,
      method: data.method,
      statusCode: data.statusCode,
      description: data.description,
      userId: data.userId,
      ipAddress: data.ipAddress,
    };

    inMemoryStore.securityEvents.push(event);
    await saveStore();
    return event;
  }
}
