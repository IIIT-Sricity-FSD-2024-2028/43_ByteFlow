import { Injectable } from "@nestjs/common";
import { inMemoryStore, getNextId, saveStore } from "../data-store";

export type LogLevel = "INFO" | "WARNING" | "ERROR" | "CRITICAL";
export type SecurityEventType =
  | "FAILED_LOGIN"
  | "REPEATED_AUTH_FAILURE"
  | "UNAUTHORIZED_ACCESS"
  | "FORBIDDEN_REQUEST"
  | "SUSPICIOUS_PATTERN"
  | "ROLE_VIOLATION"
  | "ADMIN_AUTH_EVENT"
  | "SECURITY_CHANGE";
export type SystemEventType =
  | "SERVICE_STARTED"
  | "SERVICE_STOPPED"
  | "CONFIG_CHANGE"
  | "AUTH_EVENT"
  | "DB_CONNECTION"
  | "API_FAILURE"
  | "ADMIN_ACTION"
  | "DEPLOYMENT";

export interface SystemLog {
  id: number;
  timestamp: Date;
  level: LogLevel;
  event: string;
  module: string;
  endpoint?: string;
  httpStatus?: number;
  userId?: number;
  userRole?: string;
  errorMessage?: string;
  metadata?: Record<string, any>;
}

export interface SecurityEvent {
  id: number;
  timestamp: Date;
  eventType: SecurityEventType;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  source: string;
  status: "DETECTED" | "INVESTIGATING" | "RESOLVED" | "DISMISSED";
  description: string;
  userIdentifier?: string;
  ipAddress?: string;
  endpoint?: string;
  metadata?: Record<string, any>;
}

export interface SystemEvent {
  id: number;
  timestamp: Date;
  eventType: SystemEventType;
  description: string;
  module: string;
  severity: "INFO" | "WARNING" | "ERROR";
  metadata?: Record<string, any>;
}

@Injectable()
export class SystemLoggingService {
  // ── System Logs ──────────────────────────────────────────────────

  logSystem(entry: {
    level: LogLevel;
    event: string;
    module: string;
    endpoint?: string;
    httpStatus?: number;
    userId?: number;
    userRole?: string;
    errorMessage?: string;
    metadata?: Record<string, any>;
  }): SystemLog {
    if (!inMemoryStore.systemLogs) inMemoryStore.systemLogs = [];

    const log: SystemLog = {
      id: getNextId("systemLogs"),
      timestamp: new Date(),
      ...entry,
    };

    inMemoryStore.systemLogs.push(log);

    // Keep only last 5000 logs
    if (inMemoryStore.systemLogs.length > 5000) {
      inMemoryStore.systemLogs = inMemoryStore.systemLogs.slice(-5000);
    }

    saveStore().catch(() => {});
    return log;
  }

  getSystemLogs(filters: {
    level?: LogLevel;
    module?: string;
    endpoint?: string;
    httpStatus?: number;
    from?: string;
    to?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): { logs: SystemLog[]; total: number } {
    let logs = [...(inMemoryStore.systemLogs || [])];

    if (filters.level) {
      logs = logs.filter((l) => l.level === filters.level);
    }
    if (filters.module) {
      logs = logs.filter((l) =>
        l.module.toLowerCase().includes(filters.module!.toLowerCase()),
      );
    }
    if (filters.endpoint) {
      logs = logs.filter((l) =>
        l.endpoint?.toLowerCase().includes(filters.endpoint!.toLowerCase()),
      );
    }
    if (filters.httpStatus) {
      logs = logs.filter((l) => l.httpStatus === filters.httpStatus);
    }
    if (filters.from) {
      const from = new Date(filters.from);
      logs = logs.filter((l) => new Date(l.timestamp) >= from);
    }
    if (filters.to) {
      const to = new Date(filters.to);
      logs = logs.filter((l) => new Date(l.timestamp) <= to);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      logs = logs.filter(
        (l) =>
          l.event.toLowerCase().includes(q) ||
          l.module.toLowerCase().includes(q) ||
          l.endpoint?.toLowerCase().includes(q) ||
          l.errorMessage?.toLowerCase().includes(q),
      );
    }

    logs.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    const total = logs.length;
    const offset = filters.offset || 0;
    const limit = filters.limit || 100;

    return { logs: logs.slice(offset, offset + limit), total };
  }

  getSystemLogStats(): {
    total: number;
    info: number;
    warning: number;
    error: number;
    critical: number;
  } {
    const logs = inMemoryStore.systemLogs || [];
    return {
      total: logs.length,
      info: logs.filter((l: any) => l.level === "INFO").length,
      warning: logs.filter((l: any) => l.level === "WARNING").length,
      error: logs.filter((l: any) => l.level === "ERROR").length,
      critical: logs.filter((l: any) => l.level === "CRITICAL").length,
    };
  }

  // ── Security Events ──────────────────────────────────────────────

  recordSecurityEvent(entry: {
    eventType: SecurityEventType;
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    source: string;
    description: string;
    userIdentifier?: string;
    ipAddress?: string;
    endpoint?: string;
    metadata?: Record<string, any>;
  }): SecurityEvent {
    if (!inMemoryStore.securityEvents) inMemoryStore.securityEvents = [];

    const event: SecurityEvent = {
      id: getNextId("securityEvents"),
      timestamp: new Date(),
      status: "DETECTED",
      ...entry,
    };

    inMemoryStore.securityEvents.push(event);

    // Keep only last 2000 events
    if (inMemoryStore.securityEvents.length > 2000) {
      inMemoryStore.securityEvents = inMemoryStore.securityEvents.slice(-2000);
    }

    saveStore().catch(() => {});
    return event;
  }

  getSecurityEvents(filters: {
    eventType?: SecurityEventType;
    severity?: string;
    status?: string;
    source?: string;
    from?: string;
    to?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): { events: SecurityEvent[]; total: number } {
    let events = [...(inMemoryStore.securityEvents || [])];

    if (filters.eventType) {
      events = events.filter((e) => e.eventType === filters.eventType);
    }
    if (filters.severity) {
      events = events.filter((e) => e.severity === filters.severity);
    }
    if (filters.status) {
      events = events.filter((e) => e.status === filters.status);
    }
    if (filters.source) {
      events = events.filter((e) =>
        e.source.toLowerCase().includes(filters.source!.toLowerCase()),
      );
    }
    if (filters.from) {
      const from = new Date(filters.from);
      events = events.filter((e) => new Date(e.timestamp) >= from);
    }
    if (filters.to) {
      const to = new Date(filters.to);
      events = events.filter((e) => new Date(e.timestamp) <= to);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      events = events.filter(
        (e) =>
          e.description.toLowerCase().includes(q) ||
          e.source.toLowerCase().includes(q) ||
          e.userIdentifier?.toLowerCase().includes(q),
      );
    }

    events.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    const total = events.length;
    const offset = filters.offset || 0;
    const limit = filters.limit || 100;

    return { events: events.slice(offset, offset + limit), total };
  }

  getSecurityEventStats(): {
    total: number;
    failedLogins: number;
    unauthorizedAccess: number;
    forbiddenRequests: number;
    suspiciousPatterns: number;
    critical: number;
    high: number;
  } {
    const events = inMemoryStore.securityEvents || [];
    return {
      total: events.length,
      failedLogins: events.filter((e: any) => e.eventType === "FAILED_LOGIN")
        .length,
      unauthorizedAccess: events.filter(
        (e: any) => e.eventType === "UNAUTHORIZED_ACCESS",
      ).length,
      forbiddenRequests: events.filter(
        (e: any) => e.eventType === "FORBIDDEN_REQUEST",
      ).length,
      suspiciousPatterns: events.filter(
        (e: any) => e.eventType === "SUSPICIOUS_PATTERN",
      ).length,
      critical: events.filter((e: any) => e.severity === "CRITICAL").length,
      high: events.filter((e: any) => e.severity === "HIGH").length,
    };
  }

  updateSecurityEventStatus(
    id: number,
    status: "DETECTED" | "INVESTIGATING" | "RESOLVED" | "DISMISSED",
  ): SecurityEvent | null {
    const events = inMemoryStore.securityEvents || [];
    const event = events.find((e: any) => e.id === id);
    if (!event) return null;
    event.status = status;
    saveStore().catch(() => {});
    return event;
  }

  // ── System Events ────────────────────────────────────────────────

  recordSystemEvent(entry: {
    eventType: SystemEventType;
    description: string;
    module: string;
    severity: "INFO" | "WARNING" | "ERROR";
    metadata?: Record<string, any>;
  }): SystemEvent {
    if (!inMemoryStore.systemEvents) inMemoryStore.systemEvents = [];

    const event: SystemEvent = {
      id: getNextId("systemEvents"),
      timestamp: new Date(),
      ...entry,
    };

    inMemoryStore.systemEvents.push(event);

    // Keep only last 2000 events
    if (inMemoryStore.systemEvents.length > 2000) {
      inMemoryStore.systemEvents = inMemoryStore.systemEvents.slice(-2000);
    }

    saveStore().catch(() => {});
    return event;
  }

  getSystemEvents(filters: {
    eventType?: SystemEventType;
    severity?: string;
    module?: string;
    from?: string;
    to?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): { events: SystemEvent[]; total: number } {
    let events = [...(inMemoryStore.systemEvents || [])];

    if (filters.eventType) {
      events = events.filter((e) => e.eventType === filters.eventType);
    }
    if (filters.severity) {
      events = events.filter((e) => e.severity === filters.severity);
    }
    if (filters.module) {
      events = events.filter((e) =>
        e.module.toLowerCase().includes(filters.module!.toLowerCase()),
      );
    }
    if (filters.from) {
      const from = new Date(filters.from);
      events = events.filter((e) => new Date(e.timestamp) >= from);
    }
    if (filters.to) {
      const to = new Date(filters.to);
      events = events.filter((e) => new Date(e.timestamp) <= to);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      events = events.filter(
        (e) =>
          e.description.toLowerCase().includes(q) ||
          e.module.toLowerCase().includes(q),
      );
    }

    events.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    const total = events.length;
    const offset = filters.offset || 0;
    const limit = filters.limit || 100;

    return { events: events.slice(offset, offset + limit), total };
  }

  getSystemEventStats(): {
    total: number;
    info: number;
    warning: number;
    error: number;
  } {
    const events = inMemoryStore.systemEvents || [];
    return {
      total: events.length,
      info: events.filter((e: any) => e.severity === "INFO").length,
      warning: events.filter((e: any) => e.severity === "WARNING").length,
      error: events.filter((e: any) => e.severity === "ERROR").length,
    };
  }

  // ── API Health ───────────────────────────────────────────────────

  recordApiHealth(entry: {
    endpoint: string;
    method: string;
    httpStatus: number;
    responseTimeMs: number;
    success: boolean;
    errorMessage?: string;
  }): void {
    if (!inMemoryStore.apiHealthRecords) inMemoryStore.apiHealthRecords = [];

    inMemoryStore.apiHealthRecords.push({
      id: getNextId("apiHealthRecords"),
      timestamp: new Date(),
      ...entry,
    });

    // Keep only last 5000 records
    if (inMemoryStore.apiHealthRecords.length > 5000) {
      inMemoryStore.apiHealthRecords =
        inMemoryStore.apiHealthRecords.slice(-5000);
    }

    // Don't save to disk on every request - too frequent
  }

  getApiHealthSummary(): {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    errorRate: number;
    avgResponseTime: number;
    endpoints: {
      endpoint: string;
      method: string;
      health: string;
      totalRequests: number;
      errorCount: number;
      avgResponseTime: number;
      lastFailure?: Date;
    }[];
  } {
    const records = inMemoryStore.apiHealthRecords || [];
    const totalRequests = records.length;
    const successfulRequests = records.filter((r: any) => r.success).length;
    const failedRequests = totalRequests - successfulRequests;
    const errorRate =
      totalRequests > 0
        ? Math.round((failedRequests / totalRequests) * 100)
        : 0;
    const avgResponseTime =
      totalRequests > 0
        ? Math.round(
            records.reduce(
              (sum: number, r: any) => sum + (r.responseTimeMs || 0),
              0,
            ) / totalRequests,
          )
        : 0;

    // Group by endpoint
    const endpointMap = new Map<string, any>();
    for (const record of records) {
      const key = `${record.method} ${record.endpoint}`;
      if (!endpointMap.has(key)) {
        endpointMap.set(key, {
          endpoint: record.endpoint,
          method: record.method,
          totalRequests: 0,
          errorCount: 0,
          responseTimes: [],
          lastFailure: null,
        });
      }
      const ep = endpointMap.get(key);
      ep.totalRequests++;
      if (!record.success) {
        ep.errorCount++;
        ep.lastFailure = record.timestamp;
      }
      ep.responseTimes.push(record.responseTimeMs || 0);
    }

    const endpoints = Array.from(endpointMap.values()).map((ep) => ({
      endpoint: ep.endpoint,
      method: ep.method,
      health:
        ep.errorCount === 0
          ? "healthy"
          : ep.errorCount / ep.totalRequests > 0.1
            ? "degraded"
            : "warning",
      totalRequests: ep.totalRequests,
      errorCount: ep.errorCount,
      avgResponseTime:
        ep.responseTimes.length > 0
          ? Math.round(
              ep.responseTimes.reduce((a: number, b: number) => a + b, 0) /
                ep.responseTimes.length,
            )
          : 0,
      lastFailure: ep.lastFailure,
    }));

    return {
      totalRequests,
      successfulRequests,
      failedRequests,
      errorRate,
      avgResponseTime,
      endpoints,
    };
  }
}
