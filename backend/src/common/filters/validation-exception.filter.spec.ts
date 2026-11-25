import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import {
  ArgumentsHost,
  BadRequestException,
  HttpStatus,
  NotFoundException,
} from "@nestjs/common";
import { ValidationError } from "class-validator";
import { ValidationExceptionFilter } from "./validation-exception.filter";
import { FileLoggerService } from "../logging/file-logger.service";

describe("ValidationExceptionFilter", () => {
  let tmpDir: string;
  let logger: FileLoggerService;
  let filter: ValidationExceptionFilter;

  const getLocalDateStr = (): string => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const readErrorLog = (): string => {
    const dateStr = getLocalDateStr();
    const errorFile = path.join(tmpDir, `error-${dateStr}.log`);
    return fs.existsSync(errorFile) ? fs.readFileSync(errorFile, "utf-8") : "";
  };

  const createHost = (
    method = "GET",
    url = "/api/test",
  ): { host: ArgumentsHost; getStatus: () => number; getBody: () => any } => {
    let statusCode = 200;
    let body: any;

    const response = {
      status(code: number) {
        statusCode = code;
        return response;
      },
      json(payload: any) {
        body = payload;
        return response;
      },
    };

    const request = {
      method,
      url,
      originalUrl: url,
    };

    const host = {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    } as unknown as ArgumentsHost;

    return {
      host,
      getStatus: () => statusCode,
      getBody: () => body,
    };
  };

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "validation-filter-test-"));
    logger = new FileLoggerService(tmpDir);
    filter = new ValidationExceptionFilter(logger);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("logs NotFoundException and preserves 404 response", async () => {
    const { host, getStatus, getBody } = createHost("GET", "/api/users/9");
    filter.catch(new NotFoundException("User #9 not found"), host);
    await logger.flush();

    expect(getStatus()).toBe(404);
    expect(getBody()).toEqual({
      success: false,
      data: null,
      message: "User #9 not found",
    });

    const log = readErrorLog();
    expect(log).toContain("NotFoundException");
    expect(log).toContain("User #9 not found");
    expect(log).toContain("GET /api/users/9");
    expect(log).toContain("404");
  });

  it("logs ValidationError[] and preserves validation response envelope", async () => {
    const emailError = new ValidationError();
    emailError.property = "email";
    emailError.constraints = { isEmail: "email must be an email" };

    const passwordError = new ValidationError();
    passwordError.property = "password";
    passwordError.constraints = { minLength: "too short" };

    const { host, getStatus, getBody } = createHost(
      "POST",
      "/api/auth/register",
    );
    filter.catch([emailError, passwordError], host);
    await logger.flush();

    expect(getStatus()).toBe(400);
    expect(getBody()).toEqual({
      success: false,
      data: null,
      message: "Validation failed",
      errors: [
        { field: "email", message: "email must be an email" },
        { field: "password", message: "too short" },
      ],
    });

    const log = readErrorLog();
    expect(log).toContain("ValidationError");
    expect(log).toContain("email:");
    expect(log).toContain("password:");
    expect(log).toContain("POST /api/auth/register");
    expect(log).toContain("400");
  });

  it("preserves domain field errors attached to a BadRequestException", async () => {
    const { host, getStatus, getBody } = createHost(
      "POST",
      "/api/verifications/submit",
    );
    filter.catch(
      new BadRequestException({
        statusCode: 400,
        message: "The verification submission is not valid.",
        errors: [
          "education.program: Choose a programme from the supported list.",
        ],
        fieldErrors: {
          "education.program":
            "Choose a programme from the supported list.",
        },
      }),
      host,
    );
    await logger.flush();

    expect(getStatus()).toBe(400);
    expect(getBody()).toEqual({
      success: false,
      data: null,
      message: "The verification submission is not valid.",
      errors: ["education.program: Choose a programme from the supported list."],
      fieldErrors: {
        "education.program": "Choose a programme from the supported list.",
      },
    });
  });

  it("returns safe client response and logs unknown error details", async () => {
    const error = new Error("boom");
    error.stack = "Error: boom\n    at unit-test.ts:1:1";

    const { host, getStatus, getBody } = createHost("GET", "/api/probe");
    filter.catch(error, host);
    await logger.flush();

    expect(getStatus()).toBe(500);
    expect(getBody()).toEqual({
      success: false,
      data: null,
      message: "Internal server error",
    });
    expect(JSON.stringify(getBody())).not.toContain("boom");
    expect(JSON.stringify(getBody())).not.toContain("unit-test.ts");

    const log = readErrorLog();
    expect(log).toContain("boom");
    expect(log).toContain("unit-test.ts");
    expect(log).toContain("500");
  });

  it("still sends response when logger.logError throws", () => {
    const throwingLogger = {
      logError: () => {
        throw new Error("logger failed");
      },
    } as unknown as FileLoggerService;

    const failingFilter = new ValidationExceptionFilter(throwingLogger);
    const { host, getStatus, getBody } = createHost("GET", "/api/fail");
    const stderrSpy = jest
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);

    expect(() => {
      failingFilter.catch(new NotFoundException("missing"), host);
    }).not.toThrow();

    expect(getStatus()).toBe(HttpStatus.NOT_FOUND);
    expect(getBody()).toEqual({
      success: false,
      data: null,
      message: "missing",
    });

    stderrSpy.mockRestore();
  });

  it("truncates logged message and stack to configured limits", async () => {
    const longMessage = "x".repeat(700);
    const longStack = "s".repeat(2500);
    const error = new Error(longMessage);
    error.stack = longStack;

    const { host } = createHost("GET", "/api/long");
    filter.catch(error, host);
    await logger.flush();

    const log = readErrorLog();
    const messagePart = log.split("Error:")[1] || log;
    expect(messagePart.includes("x".repeat(501))).toBe(false);
    expect(log.includes("s".repeat(2001))).toBe(false);
    expect(log.includes("x".repeat(500))).toBe(true);
  });
});
