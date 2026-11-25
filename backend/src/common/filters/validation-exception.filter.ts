import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { Request, Response } from "express";
import { ValidationError } from "class-validator";
import { FileLoggerService } from "../logging/file-logger.service";
import { TechnicalErrorsService } from "../../technical-errors/technical-errors.service";
import { SecurityEventsService } from "../../security-events/security-events.service";
import { SystemErrorsRepository } from "../../operations/system-errors.repository";

function truncateMessage(message: string, max = 500): string {
  if (message.length <= max) return message;
  return message.slice(0, max);
}

function truncateStack(
  stack: string | undefined,
  max = 2000,
): string | undefined {
  if (!stack) return undefined;
  if (stack.length <= max) return stack;
  return stack.slice(0, max);
}

function isValidationErrorArray(
  exception: unknown,
): exception is ValidationError[] {
  return (
    Array.isArray(exception) &&
    exception.every((e) => e instanceof ValidationError)
  );
}

function extractHttpExceptionMessage(exception: HttpException): string {
  const exceptionResponse = exception.getResponse();
  if (typeof exceptionResponse === "string") {
    return exceptionResponse;
  }
  if (typeof exceptionResponse === "object" && exceptionResponse !== null) {
    const msg = (exceptionResponse as { message?: string | string[] }).message;
    if (Array.isArray(msg)) {
      return msg.join(", ");
    }
    return msg || exception.message;
  }
  return exception.message;
}

@Catch()
export class ValidationExceptionFilter implements ExceptionFilter {
  constructor(
    private readonly fileLogger: FileLoggerService,
    private readonly technicalErrorsService?: TechnicalErrorsService,
    private readonly securityEventsService?: SecurityEventsService,
    private readonly systemErrorsRepository?: SystemErrorsRepository,
  ) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const res = http.getResponse<Response>();
    const req = http.getRequest<Request>();

    let status: number;
    let message = "Validation failed";
    let errors: { field: string; message: string }[] = [];
    let errorDetails: unknown;
    let fieldErrors: Record<string, string> | undefined;

    if (isValidationErrorArray(exception)) {
      status = HttpStatus.BAD_REQUEST;
      errors = exception.map((e) => ({
        field: e.property,
        message: Object.values(e.constraints || {}).join(", "),
      }));

      const compactValidationMessage = truncateMessage(
        errors.map((e) => `${e.field}: ${e.message}`).join(" | "),
      );

      this.safeLogError({
        method: req?.method,
        url: req?.originalUrl ?? req?.url,
        status,
        name: "ValidationError",
        message: compactValidationMessage,
      });
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      if (typeof exceptionResponse === "string") {
        message = exceptionResponse;
      } else if (
        typeof exceptionResponse === "object" &&
        exceptionResponse !== null
      ) {
        const responseBody = exceptionResponse as {
          message?: string;
          errors?: unknown;
          fieldErrors?: Record<string, string>;
        };
        message = responseBody.message || exception.message;
        // Domain services attach a per-field explanation to their 400s (the
        // verification form relies on it to highlight the failing input). It
        // used to be discarded here, leaving the client with a generic
        // "not valid" message and no way to correct the application.
        if (responseBody.errors !== undefined) {
          errorDetails = responseBody.errors;
        }
        if (
          responseBody.fieldErrors &&
          typeof responseBody.fieldErrors === "object"
        ) {
          fieldErrors = responseBody.fieldErrors;
        }
      }

      this.safeLogError({
        method: req?.method,
        url: req?.originalUrl ?? req?.url,
        status,
        name: exception.constructor?.name ?? "HttpException",
        message: truncateMessage(extractHttpExceptionMessage(exception)),
      });
    } else {
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      message = "Internal server error";

      const name =
        exception &&
        typeof exception === "object" &&
        "name" in exception &&
        typeof (exception as { name: unknown }).name === "string"
          ? (exception as { name: string }).name
          : "UnknownError";

      const rawMessage =
        exception instanceof Error
          ? exception.message
          : exception !== undefined && exception !== null
            ? String(exception)
            : "Unknown error";

      const stack = exception instanceof Error ? exception.stack : undefined;

      this.safeLogError({
        method: req?.method,
        url: req?.originalUrl ?? req?.url,
        status,
        name,
        message: truncateMessage(rawMessage),
        stack: truncateStack(stack),
      });
    }

    const body: Record<string, unknown> = {
      success: false,
      data: null,
      message,
    };
    if (errors.length > 0) body.errors = errors;
    else if (errorDetails !== undefined) body.errors = errorDetails;
    if (fieldErrors) body.fieldErrors = fieldErrors;

    res.status(status).json(body);

    this.recordTechnicalError(req, status, exception);
    this.recordSecurityEvent(req, status, exception);
    this.recordSystemError(req, status, exception);
  }

  private recordSecurityEvent(
    req: Request,
    status: number,
    exception: unknown,
  ): void {
    if (!this.securityEventsService) return;
    if (status !== 401 && status !== 403) return;

    try {
      const endpoint = req?.originalUrl ?? req?.url ?? "unknown";
      const method = req?.method ?? "UNKNOWN";
      const ipAddress = req?.ip;

      let description = "Access denied";
      if (exception instanceof HttpException) {
        description = truncateMessage(extractHttpExceptionMessage(exception));
      }

      // Skip login endpoints — already recorded by AuthController
      if (
        endpoint.includes("/api/auth/login") ||
        endpoint.includes("/api/auth/admin-login")
      ) {
        return;
      }

      // Skip technical-admin API errors to avoid noise
      if (
        endpoint.includes("/api/technical-errors") ||
        endpoint.includes("/api/security-events")
      ) {
        return;
      }

      const eventType =
        status === 403 ? "FORBIDDEN_ACCESS" : "UNAUTHORIZED_ACCESS";

      this.securityEventsService.record({
        eventType,
        endpoint,
        method,
        statusCode: status,
        description,
        ipAddress,
      });
    } catch {
      // Do not let recording errors break the original error flow
    }
  }

  private recordTechnicalError(
    req: Request,
    status: number,
    exception: unknown,
  ): void {
    if (!this.technicalErrorsService) return;
    try {
      let errorMessage = "Unknown error";
      let errorName = "UnknownError";
      let stack: string | undefined;

      if (isValidationErrorArray(exception)) {
        errorName = "ValidationError";
        errorMessage = exception
          .map(
            (e) =>
              `${e.property}: ${Object.values(e.constraints || {}).join(", ")}`,
          )
          .join(" | ");
      } else if (exception instanceof HttpException) {
        errorName = exception.constructor?.name ?? "HttpException";
        errorMessage = extractHttpExceptionMessage(exception);
      } else if (exception instanceof Error) {
        errorName = exception.name || "Error";
        errorMessage = exception.message;
        stack = exception.stack;
      } else if (exception !== undefined && exception !== null) {
        errorMessage = String(exception);
      }

      const endpoint = req?.originalUrl ?? req?.url ?? "unknown";
      const method = req?.method ?? "UNKNOWN";

      // Skip technical-admin API errors to avoid noise from auth validation
      if (endpoint.includes("/api/technical-errors")) return;

      // Skip 401 auth failures — these belong in Security Events, not technical errors
      if (status === 401) return;

      void this.technicalErrorsService.recordError({
        statusCode: status,
        endpoint,
        method,
        errorMessage: truncateMessage(errorMessage),
        errorName,
        stack: truncateStack(stack),
      }).catch(() => {});
    } catch {
      // Do not let recording errors break the original error flow
    }
  }

  private recordSystemError(
    req: Request,
    status: number,
    exception: unknown,
  ): void {
    if (!this.systemErrorsRepository) return;
    try {
      const endpoint = req?.originalUrl ?? req?.url ?? "unknown";
      const method = req?.method ?? "UNKNOWN";

      // Skip low-severity noise: 401, 404 on auth/login, and self-referential errors
      if (status === 401) return;
      if (endpoint.includes("/api/technical-errors")) return;
      if (endpoint.includes("/api/system-errors")) return;
      if (endpoint.includes("/api/auth/login") && status === 404) return;
      if (endpoint.includes("/api/auth/admin-login") && status === 404) return;

      // Only record 400+, skip routine validation on login/register
      if (status < 400) return;
      if (
        (endpoint.includes("/api/auth/login") ||
          endpoint.includes("/api/auth/admin-login") ||
          endpoint.includes("/api/auth/register")) &&
        status === 400
      )
        return;

      let errorMessage = "Unknown error";
      let errorName = "UnknownError";
      let stack: string | undefined;
      let title = `API Error ${status}`;

      if (isValidationErrorArray(exception)) {
        errorName = "ValidationError";
        errorMessage = exception
          .map(
            (e) =>
              `${e.property}: ${Object.values(e.constraints || {}).join(", ")}`,
          )
          .join(" | ");
        title = "Validation Error";
      } else if (exception instanceof HttpException) {
        errorName = exception.constructor?.name ?? "HttpException";
        errorMessage = extractHttpExceptionMessage(exception);
        title = `HTTP ${status} Error`;
      } else if (exception instanceof Error) {
        errorName = exception.name || "Error";
        errorMessage = exception.message;
        stack = exception.stack;
        title = `${errorName} - ${method} ${endpoint}`;
      } else if (exception !== undefined && exception !== null) {
        errorMessage = String(exception);
      }

      // Derive module from endpoint
      const moduleParts = endpoint.replace("/api/", "").split("/");
      const moduleName = moduleParts[0] || "unknown";

      // Determine affected user from request
      const affectedUser =
        req?.headers?.["x-user-id"] || undefined;
      const affectedUserRole =
        req?.headers?.["x-role"] || undefined;

      void this.systemErrorsRepository.recordError({
        title,
        message: truncateMessage(errorMessage),
        module: moduleName,
        statusCode: status,
        endpoint,
        method,
        stack: truncateStack(stack),
        affectedUser: affectedUser
          ? String(affectedUser)
          : undefined,
        affectedUserRole: affectedUserRole
          ? String(affectedUserRole)
          : undefined,
      }).catch(() => {});
    } catch {
      // Do not let recording errors break the original error flow
    }
  }

  private safeLogError(entry: {
    method?: string;
    url?: string;
    status?: number;
    name?: string;
    message: string;
    stack?: string;
  }): void {
    try {
      this.fileLogger.logError(entry);
    } catch (loggingError) {
      try {
        process.stderr.write(
          `[ValidationExceptionFilter] Failed to log error: ${String(loggingError)}\n`,
        );
      } catch {
        // swallow
      }
    }
  }
}
