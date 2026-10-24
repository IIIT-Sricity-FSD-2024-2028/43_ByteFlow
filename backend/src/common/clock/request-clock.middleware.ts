import { Injectable, NestMiddleware } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NextFunction, Request, Response } from "express";
import { ClockService } from "./clock.service";

const TEST_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

@Injectable()
export class RequestClockMiddleware implements NestMiddleware {
  constructor(
    private readonly clock: ClockService,
    private readonly config: ConfigService,
  ) {}

  use(req: Request, res: Response, next: NextFunction) {
    const allowTestDate = this.config.get<string>("ALLOW_TEST_DATE") === "true";
    const header = String(req.headers["x-test-date"] || "");
    const testDate = allowTestDate && TEST_DATE_RE.test(header) ? header : undefined;
    this.clock.run({ testDate }, () => next());
  }
}
