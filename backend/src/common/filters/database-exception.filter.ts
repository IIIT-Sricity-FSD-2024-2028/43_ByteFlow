import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { Response } from "express";
import { QueryFailedError } from "typeorm";
import { FileLoggerService } from "../logging/file-logger.service";

/**
 * Maps PostgreSQL failures to safe HTTP responses. Detail messages are never
 * forwarded to the client (they can leak schema internals), but they are
 * written to the file log for diagnosis.
 */
@Catch(QueryFailedError)
export class DatabaseExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DatabaseExceptionFilter.name);

  catch(exception: QueryFailedError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<any>();
    const driverError: any = (exception as any).driverError || {};
    const code = driverError.code as string | undefined;

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = "A database error occurred. Please try again.";

    switch (code) {
      case "23505":
        status = HttpStatus.CONFLICT;
        message = "A record with these details already exists.";
        break;
      case "23503":
        status = HttpStatus.CONFLICT;
        message = "This operation references a record that no longer exists.";
        break;
      case "23514":
        status = HttpStatus.BAD_REQUEST;
        message = "The submitted values are not allowed.";
        break;
      case "22P02":
        status = HttpStatus.BAD_REQUEST;
        message = "The submitted value has an invalid format.";
        break;
      case "40001":
      case "40P01":
        status = HttpStatus.CONFLICT;
        message = "The record was changed by another user. Please retry.";
        break;
      case "ECONNREFUSED":
      case "57P01":
      case "08006":
        status = HttpStatus.SERVICE_UNAVAILABLE;
        message = "The database is unavailable. Please try again shortly.";
        break;
      default:
        break;
    }

    try {
      FileLoggerService.writeToErrorLog({
        name: "DatabaseError",
        message: `${driverError.code || "DB"} ${driverError.constraint || ""} at ${request?.method || ""} ${request?.originalUrl || ""}: ${driverError.detail || exception.message}`,
        stack: exception.stack,
      } as any);
    } catch {
      // Logging must never mask the original error.
    }
    this.logger.error(
      `${request?.method || ""} ${request?.originalUrl || ""} -> DB ${code || "error"}: ${driverError.detail || exception.message}`,
    );

    response.status(status).json({
      success: false,
      statusCode: status,
      message,
      timestamp: new Date().toISOString(),
      path: request?.originalUrl,
    });
  }
}
