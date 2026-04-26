import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
} from "@nestjs/common";
import { Response } from "express";
import { ValidationError } from "class-validator";

@Catch()
export class ValidationExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const status = HttpStatus.BAD_REQUEST;
    let message = "Validation failed";
    let errors: { field: string; message: string }[] = [];

    if (
      exception instanceof Array &&
      exception.every((e) => e instanceof ValidationError)
    ) {
      errors = (exception as ValidationError[]).map((e) => ({
        field: e.property,
        message: Object.values(e.constraints || {}).join(", "),
      }));
    } else if (
      exception &&
      typeof exception === "object" &&
      "message" in exception
    ) {
      message = (exception as { message: string }).message;
    }

    response.status(status).json({
      success: false,
      data: null,
      message,
      errors: errors.length > 0 ? errors : undefined,
    });
  }
}
