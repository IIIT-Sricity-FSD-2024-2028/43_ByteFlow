import { Injectable } from "@nestjs/common";

export interface ApiRequestRecord {
  timestamp: string;
  method: string;
  endpoint: string;
  statusCode: number;
  responseTime: number;
}

const MAX_RECENT_REQUESTS = 100;

@Injectable()
export class ApiMetricsService {
  private totalRequests = 0;
  private successfulRequests = 0;
  private failedRequests = 0;
  private totalDurationMs = 0;
  private recentRequests: ApiRequestRecord[] = [];

  recordRequest(
    method: string,
    endpoint: string,
    statusCode: number,
    durationMs: number,
  ) {
    this.totalRequests++;
    this.totalDurationMs += durationMs;

    if (statusCode >= 200 && statusCode < 400) {
      this.successfulRequests++;
    } else {
      this.failedRequests++;
    }

    const record: ApiRequestRecord = {
      timestamp: new Date().toISOString(),
      method,
      endpoint,
      statusCode,
      responseTime: Math.round(durationMs),
    };

    this.recentRequests.push(record);

    if (this.recentRequests.length > MAX_RECENT_REQUESTS) {
      this.recentRequests = this.recentRequests.slice(-MAX_RECENT_REQUESTS);
    }
  }

  getMetrics() {
    const errorRate =
      this.totalRequests > 0
        ? Math.round((this.failedRequests / this.totalRequests) * 1000) / 10
        : 0;
    const averageResponseTime =
      this.totalRequests > 0
        ? Math.round(this.totalDurationMs / this.totalRequests)
        : 0;

    return {
      totalRequests: this.totalRequests,
      successfulRequests: this.successfulRequests,
      failedRequests: this.failedRequests,
      errorRate,
      averageResponseTime,
      recentRequests: [...this.recentRequests].reverse(),
    };
  }
}
