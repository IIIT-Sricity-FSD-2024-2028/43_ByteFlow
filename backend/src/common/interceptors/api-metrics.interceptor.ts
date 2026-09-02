import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from "@nestjs/common";
import { Observable } from "rxjs";
import { tap } from "rxjs/operators";
import { ApiMetricsService } from "../../technical-admin/api-metrics.service";

const EXCLUDED_PREFIXES = [
  "/api/technical-admin/api-metrics",
  "/api/system/health",
  "/socket.io",
];

@Injectable()
export class ApiMetricsInterceptor implements NestInterceptor {
  constructor(private readonly metricsService: ApiMetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const url: string = req.originalUrl || req.url || "";

    if (!url.startsWith("/api") || this.isExcluded(url)) {
      return next.handle();
    }

    const start = Date.now();

    return next.handle().pipe(
      tap(() => {
        const durationMs = Date.now() - start;
        const statusCode = context.switchToHttp().getResponse().statusCode;
        const method = req.method;
        const endpoint = this.cleanEndpoint(url);
        this.metricsService.recordRequest(
          method,
          endpoint,
          statusCode,
          durationMs,
        );
      }),
    );
  }

  private isExcluded(url: string): boolean {
    return EXCLUDED_PREFIXES.some((prefix) => url.startsWith(prefix));
  }

  private cleanEndpoint(url: string): string {
    const queryIndex = url.indexOf("?");
    const path = queryIndex >= 0 ? url.substring(0, queryIndex) : url;
    if (path.startsWith("/api")) {
      return path.substring(4) || "/";
    }
    return path;
  }
}
