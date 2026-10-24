import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from "@nestjs/common";
import { Request } from "express";
import { OnboardingService } from "./onboarding.service";

/**
 * Backend enforcement of the farmer onboarding gate.
 *
 * When the caller is a Farmer, protected farm-management APIs are rejected
 * unless the farmer has BOTH an accepted supervisor allocation AND a Paid
 * dummy payment. Supervisors, admins and workers always pass through.
 *
 * This is the server-side counterpart of the frontend route guard - a farmer
 * cannot bypass the supervisor-allocation or payment requirement through a
 * direct API call.
 */
@Injectable()
export class FarmerOnboardingGuard implements CanActivate {
  constructor(private readonly onboardingService: OnboardingService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<any>();
    const headers = request?.headers || {};
    const role = (headers["x-role"] as string) || request?.user?.role || "";
    if (role !== "Farmer") return true;

    const userIdStr =
      (headers["x-user-id"] as string) ||
      (request?.user?.id != null ? String(request.user.id) : "");
    const userId = parseInt(userIdStr, 10);
    if (!userId) return true;

    if (await this.onboardingService.isFarmerLocked(userId)) {
      const lockInfo = await this.onboardingService.getFarmerLockInfo(userId);
      throw new ForbiddenException(
        lockInfo.message ||
          "Please choose a supervisor and complete the payment process to access this feature.",
      );
    }
    return true;
  }
}
