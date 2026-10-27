import { Injectable, NestMiddleware } from "@nestjs/common";
import { Request, Response, NextFunction } from "express";
import { FileLoggerService } from "../logging/file-logger.service";
import * as jwt from "jsonwebtoken";
import { jwtSecret } from "../../auth/jwt.config";

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  private requests = new Map<
    string,
    { count: number; resetTime: number; warned?: boolean }
  >();
  // RATE_LIMIT_MAX exists for automated UI runs; production defaults to 100.
  private readonly LIMIT = Number(process.env.RATE_LIMIT_MAX) || 100;
  private readonly WINDOW = 60 * 1000; // 1 minute window
  private lastSweep = 0;

  constructor(private readonly fileLogger: FileLoggerService) {}

  private pruneExpired(now: number) {
    if (now - this.lastSweep < this.WINDOW) return;

    this.lastSweep = now;

    for (const [ip, rec] of this.requests) {
      if (rec.resetTime <= now) {
        this.requests.delete(ip);
      }
    }
  }

  private clientKey(req: Request): string {
    const authorization = req.headers?.authorization || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (token) {
      try {
        const payload = jwt.verify(token, jwtSecret()) as { sub?: number | string };
        if (payload?.sub != null) return `user:${payload.sub}`;
      } catch {
        // Invalid tokens fall back to IP limiting and are rejected by auth guards.
      }
    }
    return `ip:${req.ip}`;
  }

  use(req: Request, res: Response, next: NextFunction) {
    const ip = this.clientKey(req);
    const now = Date.now();

    this.pruneExpired(now);

    let record = this.requests.get(ip);

    if (!record || now > record.resetTime) {
      record = { count: 1, resetTime: now + this.WINDOW };
    } else {
      record.count++;
    }

    this.requests.set(ip, record);

    if (record.count > this.LIMIT) {
      if (!record.warned) {
        try {
          this.fileLogger.warn(
            `RATE-LIMIT ${ip} exceeded ${this.LIMIT} req/min (blocked)`,
            "RateLimit",
          );
        } catch {}
        record.warned = true;
      }
      return res.status(429).json({
        success: false,
        message: "Too many requests, please try again later.",
      });
    }

    next();
  }
}
