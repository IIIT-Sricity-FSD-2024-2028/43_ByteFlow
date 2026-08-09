import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiHeader,
} from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

@ApiTags("Presence")
@Controller("presence")
@UseGuards(RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Superuser, Supervisor, Farmer, or Worker",
  required: true,
})
@ApiHeader({
  name: "x-user-id",
  description: "User ID making the request",
  required: false,
})
export class PresenceController {
  constructor(private readonly broadcastGateway: BroadcastGateway) {}

  @Get("online")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get currently online (connected) users" })
  @ApiResponse({ status: 200, description: "Online users retrieved" })
  getOnlineUsers() {
    return this.broadcastGateway.getOnlineUsers();
  }
}
