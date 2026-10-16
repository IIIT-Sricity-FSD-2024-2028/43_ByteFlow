import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/role.enum";
import { TechnicalAdminService } from "./technical-admin.service";
import { ApiMetricsService } from "./api-metrics.service";

@ApiTags("Technical Admin")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("technical-admin")
export class TechnicalAdminController {
  constructor(
    private readonly service: TechnicalAdminService,
    private readonly apiMetricsService: ApiMetricsService,
  ) {}

  @Get("health")
  @Roles(UserRole.TECHNICAL_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get API health status" })
  @ApiResponse({ status: 200, description: "Returns API health status" })
  getHealth() {
    return this.service.getHealth();
  }

  @Get("api-metrics")
  @Roles(UserRole.TECHNICAL_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get API monitoring metrics" })
  @ApiResponse({
    status: 200,
    description: "Returns API request metrics and recent requests",
  })
  getApiMetrics() {
    return this.apiMetricsService.getMetrics();
  }

  @Get("configuration")
  @Roles(UserRole.TECHNICAL_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get read-only application configuration" })
  @ApiResponse({
    status: 200,
    description: "Returns safe, non-sensitive configuration",
  })
  getConfiguration() {
    return this.service.getConfiguration();
  }
}
