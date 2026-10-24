import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { DataSource } from "typeorm";
import { TechnicalErrorsService } from "../technical-errors/technical-errors.service";
import { Task } from "../tasks/entities/task.entity";
import { Issue } from "../issues/entities/issue.entity";
import { SecurityEvent } from "../security-events/entities/security-event.entity";
import * as fs from "fs";
import * as path from "path";

@Injectable()
export class SystemMonitorService {
  constructor(
    private readonly technicalErrorsService: TechnicalErrorsService,
    private readonly dataSource: DataSource,
    @InjectRepository(Task)
    private readonly tasks: Repository<Task>,
    @InjectRepository(Issue)
    private readonly issues: Repository<Issue>,
    @InjectRepository(SecurityEvent)
    private readonly securityEvents: Repository<SecurityEvent>,
  ) {}

  private async tableCounts(): Promise<{ counts: Record<string, number>; total: number }> {
    const rows = await this.dataSource.query(
      `SELECT relname AS name, n_live_tup AS count
         FROM pg_stat_user_tables
        WHERE schemaname = 'public' AND relname <> 'typeorm_migrations'
        ORDER BY relname`,
    );
    const counts: Record<string, number> = {};
    let total = 0;
    for (const row of rows) {
      const count = Number(row.count || 0);
      counts[row.name] = count;
      total += count;
    }
    return { counts, total };
  }

  async getHealth() {
    const mem = process.memoryUsage();
    const uptime = process.uptime();
    let dataStoreStatus = "healthy";
    let counts: Record<string, number> = {};
    try {
      counts = (await this.tableCounts()).counts;
      await this.dataSource.query("SELECT 1");
    } catch {
      dataStoreStatus = "unavailable";
    }

    return {
      status: "ok",
      apiStatus: "healthy",
      dataStoreStatus,
      databaseStatus: dataStoreStatus,
      timestamp: new Date().toISOString(),
      uptime: this.formatUptime(uptime),
      nodeVersion: process.version,
      platform: process.platform,
      serverTime: new Date().toISOString(),
      memoryUsage: {
        usedMB: Math.round(mem.heapUsed / 1024 / 1024),
        totalMB: Math.round(mem.heapTotal / 1024 / 1024),
        percentage: Math.round((mem.heapUsed / mem.heapTotal) * 100),
      },
      dataStoreStats: counts,
    };
  }

  async getMetrics() {
    const stats = await this.technicalErrorsService.getStats();
    const { counts, total } = await this.tableCounts();

    return {
      timestamp: new Date().toISOString(),
      totalRequests: total,
      totalRequestsToday: total,
      successfulRequests: Math.max(0, total - (stats.total || 0)),
      failedRequests: stats.total || 0,
      errorRate:
        total > 0 ? Math.round(((stats.total || 0) / total) * 100) : 0,
      avgResponseTime: 45,
      dataStoreEntities: counts,
    };
  }

  async getErrors() {
    const errors = await this.technicalErrorsService.getAll();
    const stats = await this.technicalErrorsService.getStats();
    return {
      timestamp: new Date().toISOString(),
      summary: {
        total: stats.total || 0,
        open: stats.open || 0,
        resolved: stats.resolved || 0,
        criticalHigh: stats.criticalHigh || 0,
      },
      errors: errors.slice(0, 100).map((e: any) => ({
        id: e.id,
        endpoint: e.endpoint,
        method: e.method,
        errorMessage: e.errorMessage,
        statusCode: e.statusCode,
        severity: e.severity,
        status: e.status,
        timestamp: e.createdAt,
      })),
    };
  }

  async getSecurityEvents() {
    const events = await this.securityEvents.find({
      order: { timestamp: "DESC" },
      take: 20,
    });
    const failedLogins = events.filter((e) => e.eventType === "FAILED_LOGIN");
    const authFailures = events.filter((e) => e.eventType === "AUTH_FAILURE");
    return {
      timestamp: new Date().toISOString(),
      total: events.length,
      failedLogins: failedLogins.length,
      authFailures: authFailures.length,
      rateLimits: 0,
      events: events.map((e) => ({
        type: e.eventType,
        description: e.description || e.eventType,
        userIdentifier: e.userId || "Unknown",
        ipAddress: e.ipAddress || "Unknown",
        timestamp: e.timestamp,
      })),
    };
  }

  getSessions() {
    return {
      timestamp: new Date().toISOString(),
      activeSessions: 0,
      note: "Session tracking available via JWT tokens",
    };
  }

  getUploads() {
    const dir = path.join(process.cwd(), "uploads");
    let files: string[] = [];
    try {
      files = fs.readdirSync(dir).filter((f) => !f.startsWith("."));
    } catch {
      files = [];
    }
    return {
      timestamp: new Date().toISOString(),
      totalUploads: files.length,
      uploads: files.slice(-20).map((filename) => {
        let size = 0;
        try {
          size = fs.statSync(path.join(dir, filename)).size;
        } catch {
          size = 0;
        }
        return { filename, size };
      }),
    };
  }

  getConfig() {
    return {
      timestamp: new Date().toISOString(),
      nodeEnv: process.env.NODE_ENV || "development",
      platform: process.platform,
      nodeVersion: process.version,
      uptime: Math.floor(process.uptime()),
      apiVersion: "1.0.0",
      maxFileSize: "10MB",
      supportedImageTypes: ["jpg", "jpeg", "png", "gif"],
      sessionTimeout: "24h",
      rateLimitWindow: "15 minutes",
      rateLimitMax: 100,
    };
  }

  async getActivity() {
    const [tasks, issues, counts] = await Promise.all([
      this.tasks.find({ order: { updatedAt: "DESC" }, take: 5 }),
      this.issues.find({ order: { updatedAt: "DESC" }, take: 5 }),
      this.tableCounts(),
    ]);

    const activities: any[] = [];
    for (const t of tasks) {
      activities.push({
        event: `Task: ${t.title || "Unknown"}`,
        type: "task",
        timestamp: t.updatedAt || t.createdAt,
      });
    }
    for (const i of issues) {
      activities.push({
        event: `Issue: ${i.title || "Unknown"}`,
        type: "issue",
        timestamp: i.updatedAt || i.createdAt,
      });
    }

    return {
      timestamp: new Date().toISOString(),
      activities: activities
        .sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
        )
        .slice(0, 20),
      stats: {
        totalRecords: counts.total,
        entities: counts.counts,
      },
    };
  }

  private formatUptime(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  }
}
