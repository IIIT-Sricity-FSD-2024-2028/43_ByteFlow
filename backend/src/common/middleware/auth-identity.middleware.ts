import { Injectable, NestMiddleware } from "@nestjs/common";
import { Request, Response, NextFunction } from "express";
import * as jwt from "jsonwebtoken";
import { jwtSecret } from "../../auth/jwt.config";
import { SessionService } from "../sessions/session.service";

/**
 * Derives the caller's identity from the signed JWT, never from the client.
 *
 * Guards and many controllers read `x-role` / `x-user-id`. Those headers used
 * to be taken as-is, so anyone could send `x-role: Superuser, x-user-id: 1`
 * and act as the Super Admin without a password. This middleware runs before
 * every guard: with a valid, still-current Bearer token it overwrites both headers with the
 * token's claims; otherwise it removes them, so the request is anonymous.
 */
// Sign-in endpoints must work for someone whose old token was revoked.
const SIGN_IN_PATHS =
  /^\/api\/auth\/(login|admin-login|register|forgot-password|reset-password)\/?(\?|$)/i;

@Injectable()
export class AuthIdentityMiddleware implements NestMiddleware {
  constructor(private readonly sessions: SessionService) {}

  async use(req: Request, res: Response, next: NextFunction) {
    delete req.headers["x-role"];
    delete req.headers["x-user-id"];

    const header = req.headers["authorization"];
    if (typeof header !== "string" || !header.startsWith("Bearer ")) return next();

    let payload: { sub?: number | string; role?: string; tv?: number };
    try {
      payload = jwt.verify(header.slice(7), jwtSecret()) as typeof payload;
    } catch {
      // Invalid or expired token: leave the request anonymous.
      return next();
    }
    if (payload?.sub === undefined || !payload?.role) return next();

    try {
      if (!(await this.sessions.isCurrent(payload))) {
        // The password was changed or reset (or the account deleted) after this
        // token was issued: refuse it on every API, not only on /auth/me.
        if (SIGN_IN_PATHS.test(req.originalUrl || "")) return next();
        return res.status(401).json({
          success: false,
          data: null,
          statusCode: 401,
          message: "Session expired. Please sign in again.",
        });
      }
    } catch (error) {
      return next(error);
    }

    req.headers["x-user-id"] = String(payload.sub);
    req.headers["x-role"] = String(payload.role);
    next();
  }
}
