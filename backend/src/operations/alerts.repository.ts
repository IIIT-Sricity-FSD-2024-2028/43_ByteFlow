import { Injectable } from "@nestjs/common";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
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
  private generateAlertId(): string {
    const now = new Date();
    const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
    const timePart = now.getTime().toString(36).slice(-4).toUpperCase();
    return `ALT-${datePart}-${timePart}`;
  }

  /**
   * Generate (and deduplicate) alerts from real system signals.
   *
   * Alerts are derived from:
   *  - CRITICAL/HIGH severity system errors (keyed by module+type signature)
   *  - Repeated failures of the same module within a window (module signature)
   *
   * Deduplication: an OPEN/ACKNOWLEDGED alert with the same signature is
   * bumped (occurrenceCount++, lastSeenAt) instead of creating a duplicate.
   */
  async hydrate(): Promise<OperationalAlert[]> {
    const errors: SystemError[] = inMemoryStore.systemErrors || [];
    const alerts = inMemoryStore.alerts || [];

    // Build signature -> count map for real system errors.
    // NOTE: createdAt values round-trip through JSON as strings, so never call
    // Date methods on them directly — normalize before use (see dateToMs).
    const dateToMs = (value: unknown): number => {
      const ms =
        value instanceof Date ? value.getTime() : new Date(value as string).getTime();
      return Number.isFinite(ms) ? ms : Date.now();
    };

    const bySignature = new Map<string, { count: number; last: Date }>();
    for (const e of errors) {
      const sig = `${e.module}:${e.type}`;
      const existing = bySignature.get(sig) || { count: 0, last: new Date(dateToMs(e.createdAt)) };
      existing.count += 1;
      existing.last = new Date(Math.max(dateToMs(existing.last), dateToMs(e.createdAt)));
      bySignature.set(sig, existing);
    }

    for (const [sig, info] of bySignature.entries()) {
      const crit = errors.filter(
        (e) => `${e.module}:${e.type}` === sig && e.severity === "Critical",
      ).length;
      const high = errors.filter(
        (e) => `${e.module}:${e.type}` === sig && e.severity === "High",
      ).length;

      // Signals: >1 same-signature error OR any critical error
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
      const severity: AlertSeverity = isCritical ? "CRITICAL" : isHigh ? "HIGH" : "MEDIUM";

      // Dedup: reuse an active alert with the same signature
      const active = alerts.find(
        (a) =>
          a.signature === sig &&
          (a.status === "OPEN" || a.status === "ACKNOWLEDGED"),
      );

      if (active) {
        active.occurrenceCount = info.count;
        active.lastSeenAt = info.last;
        active.updatedAt = new Date();
        continue;
      }

      alerts.push({
        id: getNextId("alerts"),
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
    }

    await saveStore();
    return alerts;
  }

  async findAll(filters: AlertFilters = {}): Promise<{
    items: OperationalAlert[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    await this.hydrate();
    let items = [...(inMemoryStore.alerts || [])];

    if (filters.severity) items = items.filter((a) => a.severity === filters.severity);
    if (filters.status) items = items.filter((a) => a.status === filters.status);
    if (filters.source) items = items.filter((a) => a.source === filters.source);
    if (filters.module) {
      items = items.filter((a) => a.module && a.module.toLowerCase().includes(filters.module.toLowerCase()));
    }

    items.sort(
      (a, b) => new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime(),
    );

    const total = items.length;
    const page = filters.page && filters.page > 0 ? filters.page : 1;
    const limit = filters.limit && filters.limit > 0 ? filters.limit : 20;
    const totalPages = Math.ceil(total / limit);
    const start = (page - 1) * limit;

    return { items: items.slice(start, start + limit), total, page, limit, totalPages };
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
    const items = inMemoryStore.alerts || [];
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
    const items = inMemoryStore.alerts || [];
    return items.find((a) => a.id === id) || null;
  }

  async updateStatus(
    id: number,
    status: AlertStatus,
    note?: string,
  ): Promise<OperationalAlert | null> {
    const items = inMemoryStore.alerts || [];
    const index = items.findIndex((a) => a.id === id);
    if (index === -1) return null;

    const alert = items[index];
    alert.status = status;
    alert.updatedAt = new Date();
    if (note) alert.message = `${alert.message} ${note}`;

    await saveStore();
    return alert;
  }
}
