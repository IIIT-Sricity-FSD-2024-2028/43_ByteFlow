import {
  Controller,
  Get,
  Headers,
  UseGuards,
  ForbiddenException,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiHeader } from "@nestjs/swagger";
import { AnalyticsService } from "./analytics.service";
import { UserRole } from "../common/enums/role.enum";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";

@ApiTags("Analytics")
@ApiHeader({ name: "x-role", description: "User role", required: true })
@ApiHeader({ name: "x-user-id", description: "User ID", required: true })
@Controller("analytics")
@UseGuards(RolesGuard, FarmerOnboardingGuard)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get("report")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({
    summary:
      "Get a consolidated agriculture analytics report built from the database",
  })
  async getReport(
    @Headers("x-role") role: string,
    @Headers("x-user-id") userId: string,
  ) {
    if (
      role !== UserRole.ADMIN &&
      role !== UserRole.SUPERVISOR &&
      role !== UserRole.FARMER
    ) {
      throw new ForbiddenException(
        "You do not have permission to view analytics",
      );
    }
    return this.analyticsService.getReport(
      userId ? parseInt(userId, 10) : undefined,
      role as UserRole,
    );
  }
}
