import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from "@nestjs/common";
import { inMemoryStore } from "../data-store";
import { isSupervisorVisibleToFarmers } from "./supervisor-approval";

/**
 * Backend enforcement of the supervisor verification gate.
 *
 * A Supervisor account may only use supervisor-only features once an admin has
 * APPROVED it. Supervisors whose application is still pending, was rejected, or
 * whose account is suspended/blocked are rejected with 403 — they cannot reach
 * supervisor functionality by calling the API directly.
 *
 * Non-supervisor callers (Farmer, Worker, Admin, ...) always pass through; this
 * guard only narrows the Supervisor role.
 */
@Injectable()
export class SupervisorApprovalGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<any>();
    const headers = request?.headers || {};
    const role = (headers["x-role"] as string) || request?.user?.role || "";
    if (role !== "Supervisor") return true;

    const userIdStr =
      (headers["x-user-id"] as string) ||
      (request?.user?.id != null ? String(request.user.id) : "");
    const userId = parseInt(userIdStr, 10);
    if (!userId) return true;

    const user = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(userId),
    );
    // Unknown users are handled by the RolesGuard; do not double-report here.
    if (!user) return true;

    if (!isSupervisorVisibleToFarmers(user)) {
      throw new ForbiddenException(
        "Your supervisor account is pending verification. Complete verification and await admin approval to use supervisor features.",
      );
    }

    return true;
  }
}
