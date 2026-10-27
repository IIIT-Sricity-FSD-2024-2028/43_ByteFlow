import { RateLimitMiddleware } from "./rate-limit.middleware";
import { FileLoggerService } from "../logging/file-logger.service";

describe("RateLimitMiddleware", () => {
  let middleware: RateLimitMiddleware;
  let mockWarn: jest.SpyInstance;

  beforeEach(() => {
    const mockLogger = { warn: jest.fn() } as unknown as FileLoggerService;
    middleware = new RateLimitMiddleware(mockLogger);
    mockWarn = jest.spyOn(mockLogger, "warn");
  });

  function makeReqRes(ip = "1.2.3.4") {
    const req = { ip } as any;
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    } as any;
    const next = jest.fn();
    return { req, res, next };
  }

  it("Test 1 — first 100 requests pass, 101st is blocked", () => {
    for (let i = 0; i < 100; i++) {
      const { req, res, next } = makeReqRes();
      middleware.use(req, res, next);
      expect(next).toHaveBeenCalled();
    }

    const { req, res, next } = makeReqRes();
    middleware.use(req, res, next);
    expect(res.status).toHaveBeenCalledWith(429);
    expect(next).not.toHaveBeenCalled();
  });

  it("Test 2 — warn called exactly once when crossing limit", () => {
    // Exhaust the window for a fresh IP
    for (let i = 0; i < 101; i++) {
      const { req, res, next } = makeReqRes("5.6.7.8");
      middleware.use(req, res, next);
    }

    expect(mockWarn).toHaveBeenCalledTimes(1);
    expect(mockWarn).toHaveBeenCalledWith(
      expect.stringContaining("RATE-LIMIT ip:5.6.7.8 exceeded"),
      "RateLimit",
    );
  });

  it("Test 3 — pruneExpired removes expired records", () => {
    // Seed an entry
    const { req, res, next } = makeReqRes("9.10.11.12");
    middleware.use(req, res, next);

    // Force prune with a future timestamp well beyond any window
    (middleware as any).pruneExpired(Date.now() + 120_000);

    // Next request from same IP should start a fresh window
    const { req: req2, res: res2, next: next2 } = makeReqRes("9.10.11.12");
    middleware.use(req2, res2, next2);
    expect(next2).toHaveBeenCalled();
    expect(res2.status).not.toHaveBeenCalledWith(429);
  });
});
