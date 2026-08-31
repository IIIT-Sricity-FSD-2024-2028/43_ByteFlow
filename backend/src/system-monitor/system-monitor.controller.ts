import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  ApiTags,
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
} from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { SystemMonitorService } from "./system-monitor.service";

@ApiTags("System Monitor")
@Controller("system")
@UseGuards(RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: TechnicalAdmin",
  required: true,
})
@ApiHeader({
  name: "x-user-id",
  description: "User ID of the requester",
  required: true,
})
export class SystemMonitorController {
  constructor(private readonly service: SystemMonitorService) {}

  @Get("health")
  @Roles(UserRole.TECHNICAL_ADMIN)
  @ApiOperation({ summary: "Get system health status" })
  @ApiResponse({ status: 200, description: "Returns system health metrics" })
  getHealth() {
    return this.service.getHealth();
  }

  @Get("metrics")
  @Roles(UserRole.TECHNICAL_ADMIN)
  @ApiOperation({ summary: "Get system metrics" })
  @ApiResponse({ status: 200, description: "Returns system metrics" })
  async getMetrics() {
    return this.service.getMetrics();
  }

  @Get("errors")
  @Roles(UserRole.TECHNICAL_ADMIN)
  @ApiOperation({ summary: "Get error summary and frequency" })
  @ApiResponse({ status: 200, description: "Returns error summary" })
  async getErrors() {
    return this.service.getErrors();
  }

  @Get("security-events")
  @Roles(UserRole.TECHNICAL_ADMIN)
  @ApiOperation({ summary: "Get security events" })
  @ApiResponse({ status: 200, description: "Returns security events" })
  getSecurityEvents() {
    return this.service.getSecurityEvents();
  }

  @Get("sessions")
  @Roles(UserRole.TECHNICAL_ADMIN)
  @ApiOperation({ summary: "Get active session information" })
  @ApiResponse({ status: 200, description: "Returns session info" })
  getSessions() {
    return this.service.getSessions();
  }

  @Get("uploads")
  @Roles(UserRole.TECHNICAL_ADMIN)
  @ApiOperation({ summary: "Get upload activity" })
  @ApiResponse({ status: 200, description: "Returns upload activity" })
  getUploads() {
    return this.service.getUploads();
  }

  @Get("config")
  @Roles(UserRole.TECHNICAL_ADMIN)
  @ApiOperation({ summary: "Get safe system configuration" })
  @ApiResponse({ status: 200, description: "Returns system config" })
  getConfig() {
    return this.service.getConfig();
  }

  @Get("activity")
  @Roles(UserRole.TECHNICAL_ADMIN)
  @ApiOperation({ summary: "Get recent system activity" })
  @ApiResponse({ status: 200, description: "Returns activity summary" })
  getActivity() {
    return this.service.getActivity();
  }
}
