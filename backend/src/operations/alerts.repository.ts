import { Injectable } from "@nestjs/common";
import { randomBytes } from "crypto";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  OperationalAlert,
  AlertStatus,
  AlertSeverity,
  AlertSource,
} from "./entities/operational-alert.entity";
import { SystemError } from "./entities/system-error.entity";

export interface AlertFilters {
  severity?: AlertSeverity;
  status?: AlertStatus;
  source?: AlertSource;
  module?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class AlertsRepository {
  constructor(
    @InjectRepository(OperationalAlert)
    private readonly repository: Repository<OperationalAlert>,
    @InjectRepository(SystemError)
    private readonly systemErrors: Repository<SystemError>,
  ) {}

  private generateAlertId(): string {
    const now = new Date();
    const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
    const timePart = now.getTime().toString(36).slice(-4).toUpperCase();
    return `ALT-${datePart}-${timePart}${randomBytes(3).toString("hex").toUpperCase()}`;
  }

  private dateToMs(value: unknown): number {
    const ms =
      value instanceof Date ? value.getTime() : new Date(value as string).getTime();
    return Number.isFinite(ms) ? ms : Date.now();
  }

  /** Derive and deduplicate alerts from real system errors. */
  async hydrate(): Promise<OperationalAlert[]> {
    const errors = await this.systemErrors.find();
    const alerts = await this.repository.find();

    const bySignature = new Map<string, { count: number; last: Date }>();
    for (const e of errors) {
      const sig = `${e.module}:${e.type}`;
      const existing = bySignature.get(sig) || {
        count: 0,
        last: new Date(this.dateToMs(e.createdAt)),
      };
      existing.count += 1;
      existing.last = new Date(
        Math.max(this.dateToMs(existing.last), this.dateToMs(e.createdAt)),
      );
      bySignature.set(sig, existing);
    }

    for (const [sig, info] of bySignature.entries()) {
      const crit = errors.filter(
        (e) => `${e.module}:${e.type}` === sig && e.severity === "Critical",
      ).length;
      const high = errors.filter(
        (e) => `${e.module}:${e.type}` === sig && e.severity === "High",
      ).length;

      const isCritical = crit > 0;
      const isHigh = !isCritical && high > 0;
      const isRepeated = !isCritical && !isHigh && info.count >= 2;
      if (!isCritical && !isHigh && !isRepeated) continue;

      const [module] = sig.split(":");
      const source: AlertSource = isCritical
        ? "CRITICAL_ERROR"
        : isRepeated
          ? "REPEATED_FAILURE"
          : "SYSTEM_ERROR";
      const severity: AlertSeverity = isCritical
        ? "CRITICAL"
        : isHigh
          ? "HIGH"
          : "MEDIUM";

      const active = alerts.find(
        (a) =>
          a.signature === sig &&
          (a.status === "OPEN" || a.status === "ACKNOWLEDGED"),
      );

      if (active) {
        active.occurrenceCount = info.count;
        active.lastSeenAt = info.last;
        active.updatedAt = new Date();
        await this.repository.save(active);
        continue;
      }

      const alert = this.repository.create({
        alertId: this.generateAlertId(),
        title: `${severity} alert in ${module}`,
        message: `${info.count} error${info.count > 1 ? "s" : ""} recorded in module "${module}".`,
        severity,
        status: "OPEN",
        source,
        module,
        signature: sig,
        occurrenceCount: info.count,
        firstSeenAt: info.last,
        lastSeenAt: info.last,
        createdBy: "System",
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await this.repository.save(alert);
    }

    return this.repository.find({ order: { lastSeenAt: "DESC" } });
  }

  async findAll(filters: AlertFilters = {}): Promise<{
    items: OperationalAlert[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    await this.hydrate();
    const page = filters.page && filters.page > 0 ? filters.page : 1;
    const limit = filters.limit && filters.limit > 0 ? filters.limit : 20;

    const qb = this.repository.createQueryBuilder("a");
    if (filters.severity) qb.andWhere("a.severity = :severity", { severity: filters.severity });
    if (filters.status) qb.andWhere("a.status = :status", { status: filters.status });
    if (filters.source) qb.andWhere("a.source = :source", { source: filters.source });
    if (filters.module) {
      qb.andWhere("a.module ILIKE :module", { module: `%${filters.module}%` });
    }
    const total = await qb.getCount();
    const items = await qb
      .orderBy("a.last_seen_at", "DESC")
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getStats(): Promise<{
    total: number;
    open: number;
    acknowledged: number;
    resolved: number;
    critical: number;
    high: number;
  }> {
    await this.hydrate();
    const items = await this.repository.find();
    return {
      total: items.length,
      open: items.filter((a) => a.status === "OPEN").length,
      acknowledged: items.filter((a) => a.status === "ACKNOWLEDGED").length,
      resolved: items.filter((a) => a.status === "RESOLVED").length,
      critical: items.filter((a) => a.severity === "CRITICAL").length,
      high: items.filter((a) => a.severity === "HIGH").length,
    };
  }

  async findById(id: number): Promise<OperationalAlert | null> {
    await this.hydrate();
    return this.repository.findOne({ where: { id } });
  }

  async updateStatus(
    id: number,
    status: AlertStatus,
    note?: string,
  ): Promise<OperationalAlert | null> {
    const alert = await this.repository.findOne({ where: { id } });
    if (!alert) return null;
    alert.status = status;
    alert.updatedAt = new Date();
    if (note) alert.message = `${alert.message} ${note}`;
    return this.repository.save(alert);
  }
}
