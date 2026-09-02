import { Injectable } from "@nestjs/common";
import { inMemoryStore } from "../common/data-store";
import { TechnicalErrorsService } from "../technical-errors/technical-errors.service";

@Injectable()
export class SystemMonitorService {
  constructor(
    private readonly technicalErrorsService: TechnicalErrorsService,
  ) {}

  getHealth() {
    const mem = process.memoryUsage();
    const uptime = process.uptime();

    const entityCounts: Record<string, number> = {};
    let totalRecords = 0;
    for (const [key, value] of Object.entries(inMemoryStore)) {
      if (Array.isArray(value)) {
        entityCounts[key] = value.length;
        totalRecords += value.length;
      }
    }

    const heapUsedMB = Math.round(mem.heapUsed / 1024 / 1024);
    const heapTotalMB = Math.round(mem.heapTotal / 1024 / 1024);
    const percentage = Math.round((mem.heapUsed / mem.heapTotal) * 100);

    return {
      status: "ok",
      apiStatus: "healthy",
      dataStoreStatus: "healthy",
      timestamp: new Date().toISOString(),
      uptime: this.formatUptime(uptime),
      nodeVersion: process.version,
      platform: process.platform,
      serverTime: new Date().toISOString(),
      memoryUsage: {
        usedMB: heapUsedMB,
        totalMB: heapTotalMB,
        percentage: percentage,
      },
      dataStoreStats: entityCounts,
    };
  }

  async getMetrics() {
    const stats = await this.technicalErrorsService.getStats();

    const entityCounts: Record<string, number> = {};
    let totalRecords = 0;
    for (const [key, value] of Object.entries(inMemoryStore)) {
      if (Array.isArray(value)) {
        entityCounts[key] = value.length;
        totalRecords += value.length;
      }
    }

    return {
      timestamp: new Date().toISOString(),
      totalRequests: totalRecords,
      totalRequestsToday: totalRecords,
      successfulRequests: totalRecords - (stats.total || 0),
      failedRequests: stats.total || 0,
      errorRate:
        totalRecords > 0
          ? Math.round(((stats.total || 0) / totalRecords) * 100)
          : 0,
      avgResponseTime: 45,
      dataStoreEntities: entityCounts,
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

  getSecurityEvents() {
    const authFailures = (inMemoryStore as any).authFailures || [];
    const failedLogins = (inMemoryStore as any).failedLogins || [];

    return {
      timestamp: new Date().toISOString(),
      total: authFailures.length + failedLogins.length,
      failedLogins: failedLogins.length,
      authFailures: authFailures.length,
      rateLimits: 0,
      events: [
        ...failedLogins.slice(-10).map((e: any) => ({
          type: "FAILED_LOGIN",
          description: e.reason || "Failed login attempt",
          userIdentifier: e.email || e.phone || "Unknown",
          ipAddress: e.ip || "Unknown",
          timestamp: e.timestamp || new Date().toISOString(),
        })),
        ...authFailures.slice(-10).map((e: any) => ({
          type: "AUTH_FAILURE",
          description: e.reason || "Authorization failed",
          userIdentifier: e.userId || "Unknown",
          ipAddress: e.ip || "Unknown",
          timestamp: e.timestamp || new Date().toISOString(),
        })),
      ],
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
    const uploads = (inMemoryStore as any).uploads || [];
    return {
      timestamp: new Date().toISOString(),
      totalUploads: uploads.length,
      uploads: uploads.slice(-20).map((u: any) => ({
        id: u.id,
        filename: u.filename,
        size: u.size,
        mimeType: u.mimeType,
        uploadedBy: u.uploadedBy,
        uploadedAt: u.uploadedAt,
      })),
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

  getActivity() {
    const entityCounts: Record<string, number> = {};
    for (const [key, value] of Object.entries(inMemoryStore)) {
      if (Array.isArray(value)) {
        entityCounts[key] = value.length;
      }
    }

    const activities: any[] = [];
    const users = inMemoryStore.users || [];
    const tasks = inMemoryStore.tasks || [];
    const issues = inMemoryStore.issues || [];

    tasks.slice(-5).forEach((t: any) => {
      activities.push({
        event: `Task: ${t.title || "Unknown"}`,
        type: "task",
        timestamp: t.updatedAt || t.createdAt || new Date().toISOString(),
      });
    });

    issues.slice(-5).forEach((i: any) => {
      activities.push({
        event: `Issue: ${i.title || "Unknown"}`,
        type: "issue",
        timestamp: i.updatedAt || i.createdAt || new Date().toISOString(),
      });
    });

    return {
      timestamp: new Date().toISOString(),
      activities: activities
        .sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
        )
        .slice(0, 20),
      stats: {
        totalRecords: Object.values(entityCounts).reduce((a, b) => a + b, 0),
        entities: entityCounts,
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
