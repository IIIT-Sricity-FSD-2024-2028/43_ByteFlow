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
import { SecurityEventsService } from "./security-events.service";

@ApiTags("Security Events")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("security-events")
export class SecurityEventsController {
  constructor(private readonly service: SecurityEventsService) {}

  @Get()
  @Roles(UserRole.TECHNICAL_ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get all security events" })
  @ApiResponse({ status: 200, description: "Returns list of security events" })
  findAll() {
    return this.service.getAll();
  }
}
