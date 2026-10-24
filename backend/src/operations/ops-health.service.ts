import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { SystemError } from "./entities/system-error.entity";
import { OperationalIncident } from "./entities/operational-incident.entity";
import { OperationalAlert } from "./entities/operational-alert.entity";
import { User } from "../users/entities/user.entity";
import { Task } from "../tasks/entities/task.entity";

@Injectable()
export class OpsHealthService {
  constructor(
    @InjectRepository(SystemError)
    private readonly systemErrors: Repository<SystemError>,
    @InjectRepository(OperationalIncident)
    private readonly incidents: Repository<OperationalIncident>,
    @InjectRepository(OperationalAlert)
    private readonly alerts: Repository<OperationalAlert>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Task)
    private readonly tasks: Repository<Task>,
  ) {}

  /**
   * Operational health overview for the Operational Admin.
   * Uses real database signals; does not duplicate the Technical Admin's
   * deep process diagnostics.
   */
  async getHealth() {
    const mem = process.memoryUsage();
    const uptimeSec = process.uptime();
    const [errors, incidents, alerts, users, tasks] = await Promise.all([
      this.systemErrors.find(),
      this.incidents.find(),
      this.alerts.find(),
      this.users.count(),
      this.tasks.count(),
    ]);

    const criticalErrors = errors.filter(
      (e) => e.severity === "Critical" && e.status !== "Resolved" && e.status !== "Closed",
    ).length;
    const openIncidents = incidents.filter(
      (i) => i.status === "OPEN" || i.status === "INVESTIGATING",
    ).length;
    const openAlerts = alerts.filter((a) => a.status === "OPEN").length;

    const services = await this.buildServices(errors);
    const overall =
      criticalErrors > 0 || openIncidents > 0 || openAlerts > 0
        ? "DEGRADED"
        : "OPERATIONAL";

    return {
      status: "ok",
      overall,
      uptimeSeconds: Math.floor(uptimeSec),
      uptimeHuman: this.formatUptime(uptimeSec),
      startedAt: new Date(Date.now() - uptimeSec * 1000).toISOString(),
      serverTime: new Date().toISOString(),
      nodeVersion: process.version,
      platform: process.platform,
      memory: {
        rss: mem.rss,
        heapUsed: mem.heapUsed,
        heapTotal: mem.heapTotal,
        heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 100) / 100,
      },
      errorPressure: { totalErrors: errors.length, criticalErrors },
      dataVolumes: {
        users,
        tasks,
        incidents: incidents.length,
        alerts: alerts.length,
        errors: errors.length,
      },
      openWork: { openIncidents, openAlerts },
      services,
    };
  }

  private async buildServices(errors: SystemError[]): Promise<
    Array<{
      name: string;
      status: "OPERATIONAL" | "DEGRADED" | "DOWN";
      detail: string;
    }>
  > {
    const services: Array<{
      name: string;
      status: "OPERATIONAL" | "DEGRADED" | "DOWN";
      detail: string;
    }> = [];
    const now = Date.now();
    const within = (e: any, ms: number) =>
      now - new Date(e.createdAt).getTime() < ms;

    const recentServerErrors = errors.filter(
      (e) => Number(e.statusCode) >= 500 && within(e, 15 * 60 * 1000),
    ).length;
    services.push({
      name: "API / Backend",
      status: recentServerErrors > 0 ? "DEGRADED" : "OPERATIONAL",
      detail: `uptime ${this.formatUptime(process.uptime())} · ${recentServerErrors} server errors in last 15 min`,
    });

    const openCritical = errors.filter(
      (e) =>
        e.severity === "Critical" &&
        e.status !== "Resolved" &&
        e.status !== "Closed",
    ).length;
    const recent = errors.filter((e) => within(e, 60 * 60 * 1000)).length;
    services.push({
      name: "Error Pipeline",
      status: openCritical > 0 ? "DEGRADED" : "OPERATIONAL",
      detail: `${recent} errors in last hour · ${openCritical} unresolved critical`,
    });

    return services;
  }

  private formatUptime(seconds: number): string {
    const d = Math.floor(seconds / 86400);
    const h = Math.floor((seconds % 86400) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    const parts: string[] = [];
    if (d) parts.push(`${d}d`);
    if (h) parts.push(`${h}h`);
    if (m) parts.push(`${m}m`);
    parts.push(`${s}s`);
    return parts.join(" ");
  }
}
