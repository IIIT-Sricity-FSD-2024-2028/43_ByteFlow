import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

// PostgreSQL error codes mapped to safe responses (from the original database filter).
const DATABASE_ERRORS: Record<string, [number, string]> = {
  '23505': [409, 'A record with these details already exists.'],
  '23503': [409, 'This operation references a record that no longer exists.'],
  '23514': [400, 'The submitted values are not allowed.'],
  '22P02': [400, 'The submitted value has an invalid format.'],
  '40001': [409, 'The record was changed by another user. Please retry.'],
  '40P01': [409, 'The record was changed by another user. Please retry.'],
};

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');
  constructor(private readonly onFailure?: (method: string, path: string, error: unknown) => void) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errors: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as string | { message?: string | string[]; errors?: unknown };
      if (typeof body === 'string') message = body;
      else {
        message = Array.isArray(body.message) ? body.message.join(', ') : (body.message ?? exception.message);
        errors = body.errors;
      }
    } else if (exception instanceof QueryFailedError) {
      const code = (exception.driverError as { code?: string }).code ?? '';
      [status, message] = DATABASE_ERRORS[code] ?? [status, 'A database error occurred.'];
    }

    // Details stay in the server log; clients only get the safe message.
    if (status >= 500) {
      if (status !== 503) this.onFailure?.(request.method, request.originalUrl, exception);
      this.logger.error(`${request.method} ${request.originalUrl}`, exception instanceof Error ? exception.stack : String(exception));
    }

    http.getResponse<Response>().status(status).json({
      success: false,
      statusCode: status,
      message,
      ...(errors ? { errors } : {}),
      path: request.originalUrl,
      timestamp: new Date().toISOString(),
    });
  }
}
