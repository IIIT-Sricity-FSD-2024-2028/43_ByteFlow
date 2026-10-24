import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { SystemLogRecord } from "./entities/system-log.entity";
import { SystemEventRecord } from "./entities/system-event.entity";
import { ApiHealthRecord } from "./entities/api-health-record.entity";
import { SecurityEvent } from "../../security-events/entities/security-event.entity";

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

export interface SecurityLogEvent {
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

/**
 * High-frequency operational logging.
 *
 * Writes are buffered and flushed asynchronously so request handling is never
 * blocked by the logging pipeline. Retention keeps each table bounded.
 */
@Injectable()
export class SystemLoggingService implements OnModuleDestroy {
  private logBuffer: any[] = [];
  private securityBuffer: any[] = [];
  private eventBuffer: any[] = [];
  private healthBuffer: any[] = [];
  private timer: NodeJS.Timeout | null = null;
  private pruning = false;
  private syntheticId = 0;

  constructor(
    @InjectRepository(SystemLogRecord)
    private readonly systemLogs: Repository<SystemLogRecord>,
    @InjectRepository(SecurityEvent)
    private readonly securityEvents: Repository<SecurityEvent>,
    @InjectRepository(SystemEventRecord)
    private readonly systemEvents: Repository<SystemEventRecord>,
    @InjectRepository(ApiHealthRecord)
    private readonly apiHealth: Repository<ApiHealthRecord>,
  ) {
    this.timer = setInterval(() => void this.flush(), 2000);
    this.timer.unref?.();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.flush();
  }

  private nextId(): number {
    return --this.syntheticId;
  }

  private async flush(): Promise<void> {
    const logs = this.logBuffer.splice(0);
    const security = this.securityBuffer.splice(0);
    const events = this.eventBuffer.splice(0);
    const health = this.healthBuffer.splice(0);
    try {
      if (logs.length) await this.systemLogs.insert(logs);
      if (security.length) await this.securityEvents.insert(security);
      if (events.length) await this.systemEvents.insert(events);
      if (health.length) await this.apiHealth.insert(health);
    } catch {
      // Logging must never take the application down.
    }
  }

  /** Keep each operational table bounded (called periodically). */
  private async prune(): Promise<void> {
    if (this.pruning) return;
    this.pruning = true;
    try {
      await this.systemLogs.query(
        `DELETE FROM system_logs WHERE id NOT IN (SELECT id FROM system_logs ORDER BY id DESC LIMIT 5000)`,
      );
      await this.securityEvents.query(
        `DELETE FROM security_events WHERE id NOT IN (SELECT id FROM security_events ORDER BY id DESC LIMIT 2000)`,
      );
      await this.systemEvents.query(
        `DELETE FROM system_events WHERE id NOT IN (SELECT id FROM system_events ORDER BY id DESC LIMIT 2000)`,
      );
      await this.apiHealth.query(
        `DELETE FROM api_health_records WHERE id NOT IN (SELECT id FROM api_health_records ORDER BY id DESC LIMIT 5000)`,
      );
    } catch {
      // ignore
    } finally {
      this.pruning = false;
    }
  }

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
    const log: SystemLog = {
      id: this.nextId(),
      timestamp: new Date(),
      ...entry,
    } as any;
    this.logBuffer.push({ ...log });
    if (this.logBuffer.length >= 200) void this.flush();
    return log;
  }

  async getSystemLogs(filters: {
    level?: LogLevel;
    module?: string;
    endpoint?: string;
    httpStatus?: number;
    from?: string;
    to?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: SystemLog[]; total: number }> {
    await this.flush();
    const qb = this.systemLogs.createQueryBuilder("l");
    if (filters.level) qb.andWhere("l.level = :level", { level: filters.level });
    if (filters.module) qb.andWhere("l.module ILIKE :module", { module: `%${filters.module}%` });
    if (filters.endpoint) qb.andWhere("l.endpoint ILIKE :endpoint", { endpoint: `%${filters.endpoint}%` });
    if (filters.httpStatus) qb.andWhere("l.http_status = :status", { status: filters.httpStatus });
    if (filters.from) qb.andWhere("l.timestamp >= :from", { from: new Date(filters.from) });
    if (filters.to) qb.andWhere("l.timestamp <= :to", { to: new Date(filters.to) });
    if (filters.search) {
      qb.andWhere(
        "(l.event ILIKE :search OR l.module ILIKE :search OR l.endpoint ILIKE :search OR l.error_message ILIKE :search)",
        { search: `%${filters.search}%` },
      );
    }
    const total = await qb.getCount();
    const logs = await qb
      .orderBy("l.timestamp", "DESC")
      .skip(filters.offset || 0)
      .take(filters.limit || 100)
      .getMany();
    return { logs: logs as any, total };
  }

  async getSystemLogStats(): Promise<{
    total: number;
    info: number;
    warning: number;
    error: number;
    critical: number;
  }> {
    await this.flush();
    const [total, info, warning, error, critical] = await Promise.all([
      this.systemLogs.count(),
      this.systemLogs.count({ where: { level: "INFO" } }),
      this.systemLogs.count({ where: { level: "WARNING" } }),
      this.systemLogs.count({ where: { level: "ERROR" } }),
      this.systemLogs.count({ where: { level: "CRITICAL" } }),
    ]);
    return { total, info, warning, error, critical };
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
  }): SecurityLogEvent {
    const event: SecurityLogEvent = {
      id: this.nextId(),
      timestamp: new Date(),
      status: "DETECTED",
      ...entry,
    };
    this.securityBuffer.push({
      timestamp: event.timestamp,
      eventType: event.eventType,
      severity: event.severity,
      source: event.source,
      status: event.status,
      description: event.description,
      userIdentifier: event.userIdentifier,
      ipAddress: event.ipAddress,
      endpoint: event.endpoint,
      metadata: event.metadata,
    });
    if (this.securityBuffer.length >= 100) void this.flush();
    return event;
  }

  async getSecurityEvents(filters: {
    eventType?: SecurityEventType;
    severity?: string;
    status?: string;
    source?: string;
    from?: string;
    to?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ events: SecurityLogEvent[]; total: number }> {
    await this.flush();
    const qb = this.securityEvents.createQueryBuilder("e");
    if (filters.eventType) qb.andWhere("e.event_type = :eventType", { eventType: filters.eventType });
    if (filters.severity) qb.andWhere("e.severity = :severity", { severity: filters.severity });
    if (filters.status) qb.andWhere("e.status = :status", { status: filters.status });
    if (filters.source) qb.andWhere("e.source ILIKE :source", { source: `%${filters.source}%` });
    if (filters.from) qb.andWhere("e.timestamp >= :from", { from: new Date(filters.from) });
    if (filters.to) qb.andWhere("e.timestamp <= :to", { to: new Date(filters.to) });
    if (filters.search) {
      qb.andWhere(
        "(e.description ILIKE :search OR e.source ILIKE :search OR e.user_identifier ILIKE :search)",
        { search: `%${filters.search}%` },
      );
    }
    const total = await qb.getCount();
    const rows = await qb
      .orderBy("e.timestamp", "DESC")
      .skip(filters.offset || 0)
      .take(filters.limit || 100)
      .getMany();
    const events = rows.map((e: any) => ({
      id: e.id,
      timestamp: e.timestamp,
      eventType: e.eventType,
      severity: e.severity,
      source: e.source,
      status: e.status,
      description: e.description,
      userIdentifier: e.userIdentifier,
      ipAddress: e.ipAddress,
      endpoint: e.endpoint,
      metadata: e.metadata,
    }));
    return { events, total };
  }

  async getSecurityEventStats(): Promise<{
    total: number;
    failedLogins: number;
    unauthorizedAccess: number;
    forbiddenRequests: number;
    suspiciousPatterns: number;
    critical: number;
    high: number;
  }> {
    await this.flush();
    const events = await this.securityEvents.find();
    return {
      total: events.length,
      failedLogins: events.filter((e) => e.eventType === "FAILED_LOGIN").length,
      unauthorizedAccess: events.filter((e) => e.eventType === "UNAUTHORIZED_ACCESS").length,
      forbiddenRequests: events.filter((e) => e.eventType === "FORBIDDEN_REQUEST").length,
      suspiciousPatterns: events.filter((e) => e.eventType === "SUSPICIOUS_PATTERN").length,
      critical: events.filter((e) => e.severity === "CRITICAL").length,
      high: events.filter((e) => e.severity === "HIGH").length,
    };
  }

  async updateSecurityEventStatus(
    id: number,
    status: "DETECTED" | "INVESTIGATING" | "RESOLVED" | "DISMISSED",
  ): Promise<SecurityLogEvent | null> {
    const event = await this.securityEvents.findOne({ where: { id } });
    if (!event) return null;
    event.status = status;
    await this.securityEvents.save(event);
    return event as any;
  }

  // ── System Events ────────────────────────────────────────────────

  recordSystemEvent(entry: {
    eventType: SystemEventType;
    description: string;
    module: string;
    severity: "INFO" | "WARNING" | "ERROR";
    metadata?: Record<string, any>;
  }): SystemEvent {
    const event: SystemEvent = {
      id: this.nextId(),
      timestamp: new Date(),
      ...entry,
    } as any;
    this.eventBuffer.push({ ...event });
    if (this.eventBuffer.length >= 100) void this.flush();
    return event;
  }

  async getSystemEvents(filters: {
    eventType?: SystemEventType;
    severity?: string;
    module?: string;
    from?: string;
    to?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ events: SystemEvent[]; total: number }> {
    await this.flush();
    const qb = this.systemEvents.createQueryBuilder("e");
    if (filters.eventType) qb.andWhere("e.event_type = :eventType", { eventType: filters.eventType });
    if (filters.severity) qb.andWhere("e.severity = :severity", { severity: filters.severity });
    if (filters.module) qb.andWhere("e.module ILIKE :module", { module: `%${filters.module}%` });
    if (filters.from) qb.andWhere("e.timestamp >= :from", { from: new Date(filters.from) });
    if (filters.to) qb.andWhere("e.timestamp <= :to", { to: new Date(filters.to) });
    if (filters.search) {
      qb.andWhere("(e.description ILIKE :search OR e.module ILIKE :search)", {
        search: `%${filters.search}%`,
      });
    }
    const total = await qb.getCount();
    const events = await qb
      .orderBy("e.timestamp", "DESC")
      .skip(filters.offset || 0)
      .take(filters.limit || 100)
      .getMany();
    return { events: events as any, total };
  }

  async getSystemEventStats(): Promise<{
    total: number;
    info: number;
    warning: number;
    error: number;
  }> {
    await this.flush();
    const [total, info, warning, error] = await Promise.all([
      this.systemEvents.count(),
      this.systemEvents.count({ where: { severity: "INFO" } }),
      this.systemEvents.count({ where: { severity: "WARNING" } }),
      this.systemEvents.count({ where: { severity: "ERROR" } }),
    ]);
    return { total, info, warning, error };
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
    this.healthBuffer.push({ timestamp: new Date(), ...entry });
    if (this.healthBuffer.length >= 200) void this.flush();
  }

  async getApiHealthSummary(): Promise<{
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
  }> {
    await this.flush();
    const records = await this.apiHealth.find({ order: { timestamp: "DESC" }, take: 5000 });
    const totalRequests = records.length;
    const successfulRequests = records.filter((r) => r.success).length;
    const failedRequests = totalRequests - successfulRequests;
    const errorRate =
      totalRequests > 0 ? Math.round((failedRequests / totalRequests) * 100) : 0;
    const avgResponseTime =
      totalRequests > 0
        ? Math.round(
            records.reduce((sum, r) => sum + (Number(r.responseTimeMs) || 0), 0) /
              totalRequests,
          )
        : 0;

    const endpointMap = new Map<string, any>();
    for (const record of records) {
      const key = `${record.method} ${record.endpoint}`;
      if (!endpointMap.has(key)) {
        endpointMap.set(key, {
          endpoint: record.endpoint,
          method: record.method,
          totalRequests: 0,
          errorCount: 0,
          responseTimes: [] as number[],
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

  /** Called by the maintenance loop. */
  async pruneNow(): Promise<void> {
    await this.prune();
  }
}
