import { Injectable } from "@nestjs/common";
import { inMemoryStore } from "../common/data-store";

@Injectable()
export class TechnicalAdminService {
  getHealth() {
    const mem = process.memoryUsage();
    const uptime = process.uptime();

    let dataStoreStatus = "healthy";
    try {
      const keys = Object.keys(inMemoryStore);
      if (keys.length === 0) {
        dataStoreStatus = "degraded";
      }
    } catch {
      dataStoreStatus = "unavailable";
    }

    return {
      apiStatus: "healthy",
      dataStoreStatus,
      uptime: this.formatUptime(uptime),
      uptimeSeconds: Math.floor(uptime),
      memoryUsage: {
        rss: Math.round(mem.rss / 1024 / 1024),
        heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
        heapTotal: Math.round(mem.heapTotal / 1024 / 1024),
        external: Math.round(mem.external / 1024 / 1024),
      },
      nodeVersion: process.version,
      platform: process.platform,
      environment: process.env.NODE_ENV || "development",
      serverTime: new Date().toISOString(),
    };
  }

  getConfiguration() {
    const port = Number(process.env.PORT) || 3000;
    const environment = process.env.NODE_ENV || "development";

    return {
      application: {
        environment,
        nodeVersion: process.version,
        platform: process.platform,
        version: "1.0.0",
      },
      server: {
        port,
        apiPrefix: "/api",
        host: "localhost",
      },
      limits: {
        maxFileSize: "10MB",
        rateLimitMax: 100,
        rateLimitWindow: "60 seconds",
        sessionTimeout: "24h",
      },
    };
  }

  private formatUptime(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    const parts: string[] = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    parts.push(`${secs}s`);

    return parts.join(" ");
  }
}
