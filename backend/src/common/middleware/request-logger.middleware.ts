import { Injectable, NestMiddleware } from "@nestjs/common";
import { Request, Response, NextFunction } from "express";
import { FileLoggerService } from "../logging/file-logger.service";

@Injectable()
export class RequestLoggingMiddleware implements NestMiddleware {
  constructor(private readonly fileLogger: FileLoggerService) {}

  use(req: Request, res: Response, next: NextFunction) {
    try {
      const start = Date.now();

      // Skip socket.io polling noise
      if (req.originalUrl?.startsWith("/socket.io")) {
        return next();
      }

      res.once("finish", () => {
        try {
          const userId = this.safeHeader(req.headers["x-user-id"]);
          const role = this.safeHeader(req.headers["x-role"]);

          this.fileLogger.logRequest({
            method: req.method,
            url: req.originalUrl || req.url,
            status: res.statusCode,
            durationMs: Date.now() - start,
            userId,
            role,
          });
        } catch (_err) {
          // Logging failures must never affect the completed response
        }
      });

      next();
    } catch (err) {
      next(err);
    }
  }

  private safeHeader(value: string | string[] | undefined): string {
    if (!value) return "";
    const str = Array.isArray(value) ? value[0] : value;
    return String(str).slice(0, 64);
  }
}
