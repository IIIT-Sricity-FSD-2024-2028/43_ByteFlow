import {
  Injectable,
  NestMiddleware,
  HttpStatus,
  HttpException,
} from "@nestjs/common";
import { Request, Response, NextFunction } from "express";
import { FileLoggerService } from "../logging/file-logger.service";

@Injectable()
export class ErrorHandlerMiddleware implements NestMiddleware {
  constructor(private readonly fileLogger: FileLoggerService) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const originalJson = res.json.bind(res);
    const originalSend = res.send.bind(res);

    res.json = (body: any): Response => {
      if (res.statusCode >= 400 && !req.path.includes("/socket.io")) {
        this.logError(req, res, body);
      }
      return originalJson(body);
    };

    res.send = (body: any): Response => {
      if (res.statusCode >= 400 && !req.path.includes("/socket.io")) {
        this.logError(req, res, body);
      }
      return originalSend(body);
    };

    next();
  }

  private logError(req: Request, res: Response, body: any): void {
    try {
      const message = body?.message || res.statusMessage || "Error";
      const status = res.statusCode || 500;

      this.fileLogger.logError({
        method: req.method,
        url: req.originalUrl || req.url,
        status,
        name: "HttpError",
        message: String(message).slice(0, 500),
      });
    } catch {
      // Logging must never affect the response
    }
  }
}
