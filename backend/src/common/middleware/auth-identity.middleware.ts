import { Injectable, NestMiddleware } from "@nestjs/common";
import { Request, Response, NextFunction } from "express";
import * as jwt from "jsonwebtoken";
import { jwtSecret } from "../../auth/jwt.config";

/**
 * Derives the caller's identity from the signed JWT, never from the client.
 *
 * Guards and many controllers read `x-role` / `x-user-id`. Those headers used
 * to be taken as-is, so anyone could send `x-role: Superuser, x-user-id: 1`
 * and act as the Super Admin without a password. This middleware runs before
 * every guard: with a valid Bearer token it overwrites both headers with the
 * token's claims; otherwise it removes them, so the request is anonymous.
 */
@Injectable()
export class AuthIdentityMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction) {
    delete req.headers["x-role"];
    delete req.headers["x-user-id"];

    const header = req.headers["authorization"];
    if (typeof header === "string" && header.startsWith("Bearer ")) {
      try {
        const payload = jwt.verify(header.slice(7), jwtSecret()) as {
          sub?: number | string;
          role?: string;
        };
        if (payload?.sub !== undefined && payload?.role) {
          req.headers["x-user-id"] = String(payload.sub);
          req.headers["x-role"] = String(payload.role);
        }
      } catch {
        // Invalid or expired token: leave the request anonymous.
      }
    }

    next();
  }
}
