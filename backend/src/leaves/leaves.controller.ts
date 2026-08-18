import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Headers,
  UseGuards,
} from "@nestjs/common";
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
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";
import { LeavesService } from "./leaves.service";
import { ApplyLeaveDto } from "./dto/apply-leave.dto";

@ApiTags("Leaves")
@Controller("leaves")
@UseGuards(RolesGuard, FarmerOnboardingGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Superuser, Supervisor, Farmer, or Worker",
  required: true,
})
@ApiHeader({
  name: "x-user-id",
  description: "User ID of the requester",
  required: false,
})
export class LeavesController {
  constructor(private readonly service: LeavesService) {}

  @Get(":userId")
  @ApiOperation({ summary: "Get leave requests by user ID" })
  @ApiResponse({
    status: 200,
    description: "Returns leave requests for the user",
  })
  getByUser(@Param("userId") userId: string) {
    return this.service.getByUser(+userId);
  }

  @Get("pending/all")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get all pending leave requests" })
  @ApiResponse({ status: 200, description: "Returns list of pending leaves" })
  getPending() {
    return this.service.getPending();
  }

  @Post()
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Apply for leave" })
  @ApiResponse({ status: 201, description: "Leave request submitted" })
  apply(@Body() dto: ApplyLeaveDto, @Headers("x-user-id") userId: string) {
    if (userId) {
      dto.userId = parseInt(userId, 10);
    }
    return this.service.apply(dto);
  }

  @Patch(":id/approve")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Approve a leave request" })
  @ApiResponse({ status: 200, description: "Leave request approved" })
  approve(@Param("id") id: string, @Headers("x-user-id") userId: string) {
    const approverId = userId ? parseInt(userId, 10) : 1;
    return this.service.approve(+id, approverId);
  }

  @Patch(":id/reject")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Reject a leave request" })
  @ApiResponse({ status: 200, description: "Leave request rejected" })
  reject(@Param("id") id: string, @Headers("x-user-id") userId: string) {
    const approverId = userId ? parseInt(userId, 10) : 1;
    return this.service.reject(+id, approverId);
  }
}
